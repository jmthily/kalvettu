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
  type EffectiveEntitlements,
} from './compose-entitlements';
import {
  listStandaloneCoverage,
  memorialAlreadyHasStandalone,
  previewStandaloneCheckout,
  type StandaloneCheckoutPreview,
  type StandaloneCoverageItem,
} from './standalone-coverage';
import {
  assertExtraAdminAllowed,
  assertFamilyTreeCapacity,
  assertGalleryUploadAllowed,
  assertEventTypeAccess,
  assertTributeContentAllowed,
  assertTributeUploadAllowed,
  BOOK_UPDATE_FIELDS,
  definedFields,
  PORTRAIT_DECOR_FIELDS,
} from './feature-access';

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

  async requireFeature(
    memorialId: string,
    feature: FeatureKey,
  ): Promise<EffectiveEntitlements> {
    const profile = await this.getProfile(memorialId);
    const ent = await this.getEffectiveEntitlements(profile);
    this.assertFeatureAccess(ent, feature);
    return ent;
  }

  async requireEventAccess(
    memorialId: string,
    eventType?: string,
  ): Promise<EffectiveEntitlements> {
    const ent = await this.getEffectiveEntitlementsById(memorialId);
    assertEventTypeAccess(ent, eventType);
    return ent;
  }

  async requireTributeContent(
    memorialId: string,
    message: string,
  ): Promise<EffectiveEntitlements> {
    const ent = await this.getEffectiveEntitlementsById(memorialId);
    assertTributeContentAllowed(ent, message);
    return ent;
  }

  async requireTributeUpload(
    memorialId: string,
    mediaType: string,
  ): Promise<EffectiveEntitlements> {
    const ent = await this.getEffectiveEntitlementsById(memorialId);
    assertTributeUploadAllowed(ent, mediaType);
    return ent;
  }

  async requireGalleryUpload(
    memorialId: string,
    mediaType: string,
    currentGalleryCount: number,
    fileSize?: number,
  ): Promise<EffectiveEntitlements> {
    const profile = await this.getProfile(memorialId);
    const ent = await this.getEffectiveEntitlements(profile);
    assertGalleryUploadAllowed(ent, mediaType, currentGalleryCount);
    if (fileSize && fileSize > 0) {
      this.assertQuotaAvailable(ent, profile, fileSize);
    }
    return ent;
  }

  async requireFamilyTreeCapacity(
    memorialId: string,
    currentCount: number,
    additional = 1,
  ): Promise<EffectiveEntitlements> {
    const ent = await this.getEffectiveEntitlementsById(memorialId);
    assertFamilyTreeCapacity(ent, currentCount, additional);
    return ent;
  }

  async requirePortraitUpload(
    memorialId: string,
    fileSize?: number,
  ): Promise<EffectiveEntitlements> {
    const profile = await this.getProfile(memorialId);
    const ent = await this.getEffectiveEntitlements(profile);
    this.assertFeatureAccess(ent, 'basicPortrait');
    if (fileSize && fileSize > 0) {
      this.assertQuotaAvailable(ent, profile, fileSize);
    }
    return ent;
  }

  async requireExtraAdmin(memorialId: string): Promise<void> {
    const ent = await this.getEffectiveEntitlementsById(memorialId);
    assertExtraAdminAllowed(ent);
  }

  async requireMemorialUpdateAccess(
    memorialId: string,
    dto: Record<string, unknown>,
  ): Promise<void> {
    const ent = await this.getEffectiveEntitlementsById(memorialId);
    if (definedFields(dto, BOOK_UPDATE_FIELDS).length > 0) {
      this.assertFeatureAccess(ent, 'kalvettuBook');
    }
    if (definedFields(dto, PORTRAIT_DECOR_FIELDS).length > 0) {
      this.assertFeatureAccess(ent, 'portraitDecor');
    }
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
    return memorialAlreadyHasStandalone(product, ent.features);
  }

  private packageFeatures(ent: EffectiveEntitlements): FeatureKey[] {
    const pkg = this.catalogue.getPackage(ent.planId);
    return pkg?.features ?? [];
  }

  listStandaloneCoverage(ent: EffectiveEntitlements): StandaloneCoverageItem[] {
    return listStandaloneCoverage(
      this.catalogue.listPublicStandalones(),
      ent.features,
      this.packageFeatures(ent),
    );
  }

  previewStandaloneCheckout(
    ent: EffectiveEntitlements,
    productIds: string[],
  ): StandaloneCheckoutPreview {
    return previewStandaloneCheckout(
      this.catalogue.listPublicStandalones(),
      productIds,
      ent.features,
      this.packageFeatures(ent),
    );
  }
}
