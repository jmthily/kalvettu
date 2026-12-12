import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { HistoryService } from '../../history/history.service';
import { AuthService } from '../../auth/auth.service';
import type { AuthUserPayload, ProfileRecord } from '../../common/types';
import { DynamoDbService } from '../../dynamodb/dynamodb.service';
import { isoNow, newId } from '../../common/utils';
import { CatalogueService } from '../catalogue/catalogue.service';
import {
  addYearsIso,
  packagePrice,
  snapshotFromPackage,
  type PlanId,
} from '../catalogue/product-catalogue.v2';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PurchasesService } from '../purchases/purchases.service';

export type ComplimentaryGrantInput = {
  planId: PlanId;
  reason: string;
  /** Optional override; default = plan one-time hosting years from now (or open for free). */
  expiresAt?: string;
};

@Injectable()
export class GrantsService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly catalogue: CatalogueService,
    private readonly entitlements: EntitlementsService,
    private readonly purchases: PurchasesService,
    private readonly history: HistoryService,
    private readonly auth: AuthService,
  ) {}

  private profilesTable() {
    return this.db.table('profiles');
  }

  async assertPlatformBillingAdmin(user: AuthUserPayload): Promise<void> {
    if (user.role !== 'admin' || !user.email) {
      throw new ForbiddenException(
        'Only the platform owner can grant complimentary packages',
      );
    }
    const ok = await this.auth.isPlatformOwnerEmail(user.email);
    if (!ok) {
      throw new ForbiddenException(
        'Only the platform owner can grant complimentary packages',
      );
    }
  }

  async grantComplimentary(
    memorialId: string,
    user: AuthUserPayload,
    input: ComplimentaryGrantInput,
  ) {
    await this.assertPlatformBillingAdmin(user);
    if (!input.reason?.trim()) {
      throw new BadRequestException('reason is required');
    }

    const catalogue = this.catalogue.getCatalogue();
    if (
      input.planId === 'legacy' &&
      !catalogue.featureFlags.legacyPlanEnabled
    ) {
      throw new BadRequestException(
        'Legacy plan is feature-flagged off until multi-memorial storage is ready',
      );
    }

    const product = this.catalogue.getPackage(input.planId);
    if (!product || (!product.active && input.planId !== 'free')) {
      throw new BadRequestException(`Plan not available: ${input.planId}`);
    }

    const profile = await this.entitlements.getProfile(memorialId);
    const now = isoNow();
    const snapshot = snapshotFromPackage(
      product,
      'complimentary',
      now,
      input.reason.trim(),
      'one_time',
    );
    const oneTime = packagePrice(product, 'one_time');
    const hostingExpiresAt =
      input.planId === 'free'
        ? undefined
        : (input.expiresAt ??
          addYearsIso(now, oneTime?.hostingYears ?? 10));

    const grantId = newId();
    await this.purchases.putPurchase({
      memorialId,
      sk: `PURCHASE#${grantId}`,
      type: 'complimentary_grant',
      purchaseId: grantId,
      grantId,
      productId: product.productId,
      kind: 'package',
      packageId: product.packageId,
      planId: product.packageId,
      billingModel: 'COMPLIMENTARY',
      catalogueVersion: snapshot.catalogueVersion,
      features: snapshot.features,
      limits: snapshot.limits,
      reason: input.reason.trim(),
      grantedByEmail: user.email ?? 'owner',
      activatedAt: now,
      expiresAt: hostingExpiresAt ?? null,
      status: 'active',
      source: 'complimentary',
      priceMinor: snapshot.priceMinor,
      createdAt: now,
    });

    const updates: Partial<ProfileRecord> = {
      plan: product.packageId,
      planStatus: 'active',
      planCatalogueVersion: snapshot.catalogueVersion,
      entitlementSnapshot: snapshot as unknown as Record<string, unknown>,
      hostingStatus: 'ACTIVE',
      hostingActivatedAt: now,
      hostingExpiresAt,
      grandfathered: false,
      planActivatedAt: now,
      planSelectedAt: profile.planSelectedAt ?? now,
      paymentMethod: 'free',
      updatedAt: now,
    };

    await this.db.update(
      this.profilesTable(),
      { profileId: memorialId },
      updates,
    );

    await this.history.record({
      memorialId,
      actorEmail: user.email ?? 'owner',
      actorSub: user.sub,
      action: 'billing.complimentary_grant',
      entity: 'billing',
      entityId: grantId,
      summary: `Complimentary ${product.packageId} granted: ${input.reason.trim()}`,
      detail: {
        grantId,
        planId: product.packageId,
        productId: product.productId,
        hostingExpiresAt,
      },
    });

    const refreshed = await this.entitlements.getProfile(memorialId);
    return {
      grantId,
      entitlements: await this.entitlements.getEffectiveEntitlements(refreshed),
    };
  }
}
