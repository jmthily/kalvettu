import { ForbiddenException, Injectable } from '@nestjs/common';
import { DynamoDbService } from '../../dynamodb/dynamodb.service';
import { HistoryService } from '../../history/history.service';
import { AuthService } from '../../auth/auth.service';
import type { AuthUserPayload, ProfileRecord } from '../../common/types';
import { isoNow, newId } from '../../common/utils';
import { CatalogueService } from '../catalogue/catalogue.service';
import {
  snapshotFromPackage,
  type EntitlementSnapshot,
  type PlanId,
} from '../catalogue/product-catalogue.v2';
import { PurchasesService } from '../purchases/purchases.service';

export type GrandfatherReportRow = {
  memorialId: string;
  slug: string;
  fullName: string;
  currentPlan?: string;
  action:
    | 'skip_has_purchase'
    | 'mirror_snapshot_to_purchase'
    | 'apply_free'
    | 'apply_kalvettu'
    | 'apply_existing_plan';
  targetPlan: PlanId;
  notes?: string;
};

@Injectable()
export class GrandfatherService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly catalogue: CatalogueService,
    private readonly purchases: PurchasesService,
    private readonly history: HistoryService,
    private readonly auth: AuthService,
  ) {}

  private profilesTable() {
    return this.db.table('profiles');
  }

  private async assertOwner(user: AuthUserPayload) {
    if (user.role !== 'admin' || !user.email) {
      throw new ForbiddenException('Platform owner only');
    }
    const ok = await this.auth.isPlatformOwnerEmail(user.email);
    if (!ok) throw new ForbiddenException('Platform owner only');
  }

  private async classify(
    profile: ProfileRecord,
  ): Promise<GrandfatherReportRow> {
    const base = {
      memorialId: profile.profileId,
      slug: profile.slug,
      fullName: profile.fullName,
      currentPlan: profile.plan,
    };

    const existing = await this.purchases.listActivePurchases(
      profile.profileId,
    );
    const hasGrandfatherOrPackage = existing.some(
      (p) =>
        p.kind === 'package' &&
        (p.source === 'grandfather' ||
          p.source === 'complimentary' ||
          p.source === 'purchase' ||
          p.source === 'free_signup'),
    );
    if (hasGrandfatherOrPackage) {
      return {
        ...base,
        action: 'skip_has_purchase',
        targetPlan: (profile.plan as PlanId) ?? 'kalvettu',
        notes: 'Active package purchase row already present',
      };
    }

    if (profile.entitlementSnapshot) {
      const snap = profile.entitlementSnapshot as unknown as EntitlementSnapshot;
      return {
        ...base,
        action: 'mirror_snapshot_to_purchase',
        targetPlan: (snap.planId as PlanId) ?? (profile.plan as PlanId) ?? 'kalvettu',
        notes:
          'Preserve existing snapshot features/limits (no downgrade); write purchase row',
      };
    }

    if (profile.plan === 'free') {
      return { ...base, action: 'apply_free', targetPlan: 'free' };
    }
    if (
      profile.plan === 'family' ||
      profile.plan === 'kalvettu' ||
      profile.plan === 'legacy'
    ) {
      const target: PlanId =
        profile.plan === 'legacy' &&
        !this.catalogue.getCatalogue().featureFlags.legacyPlanEnabled
          ? 'kalvettu'
          : profile.plan;
      return { ...base, action: 'apply_existing_plan', targetPlan: target };
    }
    return { ...base, action: 'apply_kalvettu', targetPlan: 'kalvettu' };
  }

  async dryRun(user: AuthUserPayload) {
    await this.assertOwner(user);
    const profiles = await this.db.scan<ProfileRecord>(this.profilesTable());
    const rows: GrandfatherReportRow[] = [];
    for (const p of profiles) {
      rows.push(await this.classify(p));
    }
    return {
      dryRun: true,
      catalogueVersion: this.catalogue.getCatalogue().version,
      total: rows.length,
      skip_has_purchase: rows.filter((r) => r.action === 'skip_has_purchase')
        .length,
      mirror_snapshot_to_purchase: rows.filter(
        (r) => r.action === 'mirror_snapshot_to_purchase',
      ).length,
      apply_free: rows.filter((r) => r.action === 'apply_free').length,
      apply_kalvettu: rows.filter((r) => r.action === 'apply_kalvettu').length,
      apply_existing_plan: rows.filter((r) => r.action === 'apply_existing_plan')
        .length,
      rows,
    };
  }

  async apply(user: AuthUserPayload) {
    await this.assertOwner(user);
    const profiles = await this.db.scan<ProfileRecord>(this.profilesTable());
    const now = isoNow();
    let updated = 0;
    let skipped = 0;
    let mirrored = 0;

    for (const profile of profiles) {
      const row = await this.classify(profile);
      if (row.action === 'skip_has_purchase') {
        skipped += 1;
        continue;
      }

      if (row.action === 'mirror_snapshot_to_purchase') {
        const snap = profile.entitlementSnapshot as unknown as EntitlementSnapshot;
        const purchaseId = newId();
        await this.purchases.putPurchase({
          memorialId: profile.profileId,
          sk: `PURCHASE#${purchaseId}`,
          type: 'grandfather',
          purchaseId,
          productId: snap.productId ?? `pkg_${snap.planId}`,
          kind: 'package',
          packageId: snap.planId,
          planId: snap.planId,
          billingModel: snap.billingModel ?? 'COMPLIMENTARY',
          catalogueVersion: snap.catalogueVersion,
          features: snap.features,
          limits: snap.limits,
          activatedAt:
            profile.hostingActivatedAt ?? snap.grantedAt ?? profile.createdAt,
          expiresAt:
            snap.planId === 'free'
              ? null
              : (profile.hostingExpiresAt ?? null),
          status: 'active',
          source: snap.source === 'free_signup' ? 'free_signup' : 'grandfather',
          priceMinor: snap.priceMinor ?? 0,
          reason: snap.reason ?? 'Mirrored existing entitlement snapshot',
          createdAt: now,
        });
        mirrored += 1;
        updated += 1;
        continue;
      }

      const product = this.catalogue.requirePackage(row.targetPlan);
      const activatedAt =
        profile.planActivatedAt ?? profile.createdAt ?? now;
      const snapshot = snapshotFromPackage(
        product,
        row.action === 'apply_free' ? 'free_signup' : 'grandfather',
        activatedAt,
        'Build 1 grandfather migration (USD catalogue v2)',
      );
      // Grandfather: open-ended expiry (approved — no forced pay / no silent downgrade)
      const hostingExpiresAt =
        row.targetPlan === 'free' ? undefined : null;

      const purchaseId = newId();
      await this.purchases.putPurchase({
        memorialId: profile.profileId,
        sk: `PURCHASE#${purchaseId}`,
        type: 'grandfather',
        purchaseId,
        productId: product.productId,
        kind: 'package',
        packageId: product.packageId,
        planId: product.packageId,
        billingModel: 'COMPLIMENTARY',
        catalogueVersion: snapshot.catalogueVersion,
        features: snapshot.features,
        limits: snapshot.limits,
        activatedAt,
        expiresAt: hostingExpiresAt,
        status: 'active',
        source: row.action === 'apply_free' ? 'free_signup' : 'grandfather',
        priceMinor: 0,
        reason: 'Build 1 grandfather migration (USD catalogue v2)',
        createdAt: now,
      });

      await this.db.update(
        this.profilesTable(),
        { profileId: profile.profileId },
        {
          plan: product.packageId,
          planStatus: profile.planStatus ?? 'active',
          planCatalogueVersion: snapshot.catalogueVersion,
          entitlementSnapshot: snapshot as unknown as Record<string, unknown>,
          hostingStatus: 'ACTIVE',
          hostingActivatedAt: activatedAt,
          hostingExpiresAt: hostingExpiresAt ?? undefined,
          grandfathered: row.action !== 'apply_free',
          planActivatedAt: activatedAt,
          planSelectedAt: profile.planSelectedAt ?? activatedAt,
          updatedAt: now,
        },
      );

      await this.history.record({
        memorialId: profile.profileId,
        actorEmail: user.email ?? 'owner',
        actorSub: user.sub,
        action: 'billing.grandfather',
        entity: 'billing',
        summary: `Grandfathered entitlements → ${product.packageId}`,
        detail: {
          targetPlan: product.packageId,
          purchaseId,
          catalogueVersion: snapshot.catalogueVersion,
        },
      });

      updated += 1;
    }

    return {
      dryRun: false,
      updated,
      skipped,
      mirrored,
      ranAt: now,
      catalogueVersion: this.catalogue.getCatalogue().version,
    };
  }
}
