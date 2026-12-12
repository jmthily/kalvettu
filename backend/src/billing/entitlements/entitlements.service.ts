import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DynamoDbService } from '../../dynamodb/dynamodb.service';
import type { ProfileRecord } from '../../common/types';
import { CatalogueService } from '../catalogue/catalogue.service';
import {
  type FeatureKey,
  type PlanId,
} from '../catalogue/product-catalogue.v2';
import { PurchasesService } from '../purchases/purchases.service';
import {
  composeEntitlements,
  productAlreadyIncluded,
  type EffectiveEntitlements,
} from './compose-entitlements';

export type { EffectiveEntitlements } from './compose-entitlements';

@Injectable()
export class EntitlementsService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly catalogue: CatalogueService,
    private readonly purchases: PurchasesService,
  ) {}

  private profilesTable() {
    return this.db.table('profiles');
  }

  async getProfile(memorialId: string): Promise<ProfileRecord> {
    const profile = await this.db.get<ProfileRecord>(this.profilesTable(), {
      profileId: memorialId,
    });
    if (!profile) throw new NotFoundException('Memorial not found');
    return profile;
  }

  async getEffectiveEntitlements(
    profile: ProfileRecord,
  ): Promise<EffectiveEntitlements> {
    const catalogue = this.catalogue.getCatalogue();
    const purchases = await this.purchases.listActivePurchases(
      profile.profileId,
    );
    return composeEntitlements({
      memorialId: profile.profileId,
      profile,
      catalogue,
      purchases,
    });
  }

  /** Sync helper when purchases already loaded (tests / batch). */
  getEffectiveEntitlementsSync(
    profile: ProfileRecord,
    purchases: Parameters<typeof composeEntitlements>[0]['purchases'] = [],
  ): EffectiveEntitlements {
    return composeEntitlements({
      memorialId: profile.profileId,
      profile,
      catalogue: this.catalogue.getCatalogue(),
      purchases,
    });
  }

  async getEffectiveEntitlementsById(
    memorialId: string,
  ): Promise<EffectiveEntitlements> {
    const profile = await this.getProfile(memorialId);
    return this.getEffectiveEntitlements(profile);
  }

  hasFeature(ent: EffectiveEntitlements, feature: FeatureKey): boolean {
    return ent.features.includes(feature);
  }

  assertFeatureAccess(
    ent: EffectiveEntitlements,
    feature: FeatureKey,
  ): void {
    if (!this.hasFeature(ent, feature)) {
      throw new ForbiddenException(
        `Memorial does not include feature: ${feature}`,
      );
    }
    const readOnlyOk: FeatureKey[] = [
      'dataExport',
      'publicMemorial',
      'bookPreviewBasic',
      'privacyLevels',
      'basicPortrait',
      'careGestures',
      'tributesWrite',
    ];
    if (
      ent.hostingStatus !== 'ACTIVE' &&
      ent.hostingStatus !== 'GRACE' &&
      !readOnlyOk.includes(feature)
    ) {
      throw new ForbiddenException(
        `Memorial hosting is ${ent.hostingStatus}; feature writes are disabled`,
      );
    }
  }

  getStorageAllowance(ent: EffectiveEntitlements): number {
    return ent.limits.storageBytes;
  }

  getStorageUsage(profile: ProfileRecord): number {
    return Number(profile.storageBytesUsed ?? 0);
  }

  assertQuotaAvailable(
    ent: EffectiveEntitlements,
    profile: ProfileRecord,
    additionalBytes: number,
  ): void {
    const used = this.getStorageUsage(profile);
    const allowance = this.getStorageAllowance(ent);
    if (used + additionalBytes > allowance) {
      throw new ForbiddenException(
        `Storage quota exceeded (${used} + ${additionalBytes} > ${allowance} bytes)`,
      );
    }
  }

  getHostingExpiry(ent: EffectiveEntitlements): string | undefined {
    return ent.hostingExpiresAt;
  }

  getActivePurchases(ent: EffectiveEntitlements) {
    return ent.activePurchases;
  }

  getActiveAddOns(ent: EffectiveEntitlements) {
    return ent.activeAddOns;
  }

  getAvailableUpgrades(ent: EffectiveEntitlements): PlanId[] {
    const order: PlanId[] = ['free', 'family', 'kalvettu', 'legacy'];
    const idx = order.indexOf(ent.planId);
    const catalogue = this.catalogue.getCatalogue();
    return order.slice(idx + 1).filter((id) => {
      const product = this.catalogue.getPackage(id);
      if (!product?.active) return false;
      if (id === 'legacy' && !catalogue.featureFlags.legacyPlanEnabled) {
        return false;
      }
      return true;
    });
  }

  /**
   * True when every feature of the standalone is already covered
   * (do not charge again).
   */
  isStandaloneRedundant(
    ent: EffectiveEntitlements,
    productId: string,
  ): boolean {
    const product = this.catalogue.getProduct(productId);
    if (!product || product.kind !== 'standalone') return false;
    return productAlreadyIncluded(ent, product.features);
  }
}
