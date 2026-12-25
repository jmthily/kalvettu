/**
 * Pure entitlement composer — Free base ∪ active purchases ∪ profile fallback.
 * Stripe-independent; Kalvettu owns feature access.
 */

import type { ProfileRecord } from '../../common/types';
import {
  FREE_FEATURES,
  FREE_LIMITS,
  PLAN_RANK,
  applyLimitDelta,
  maxPlanId,
  mergeLimitsMax,
  type BillingModel,
  type EntitlementSnapshot,
  type FeatureKey,
  type HostingStatus,
  type PlanId,
  type PlanLimits,
  type ProductCatalogueV2,
} from '../catalogue/product-catalogue.v2';

export type ActivePurchase = {
  purchaseId: string;
  productId: string;
  kind: 'package' | 'standalone';
  packageId?: PlanId;
  billingModel: BillingModel;
  catalogueVersion: string;
  features: FeatureKey[];
  limits?: PlanLimits;
  limitDelta?: Partial<PlanLimits>;
  status: string;
  activatedAt: string;
  /** null/undefined = no expiry (Free forever / grandfather open-ended). */
  expiresAt?: string | null;
  source:
    | 'purchase'
    | 'complimentary'
    | 'grandfather'
    | 'free_signup'
    | 'composed'
    | 'profile_snapshot';
  eventId?: string;
  priceMinor?: number;
  reason?: string;
};

export type EffectiveEntitlements = {
  memorialId: string;
  planId: PlanId;
  planStatus: string;
  catalogueVersion: string;
  billingModel: BillingModel;
  hostingStatus: HostingStatus;
  hostingActivatedAt?: string;
  hostingExpiresAt?: string;
  grandfathered: boolean;
  /** Display/cache snapshot of the primary package (not sole source of truth). */
  snapshot: EntitlementSnapshot;
  features: FeatureKey[];
  limits: PlanLimits;
  activePurchases: ActivePurchase[];
  activeAddOns: ActivePurchase[];
  featureFlags: ProductCatalogueV2['featureFlags'];
};

function isPurchaseActive(p: ActivePurchase, nowMs: number): boolean {
  if (p.status && p.status !== 'active') return false;
  if (p.expiresAt == null || p.expiresAt === '') return true;
  const exp = new Date(p.expiresAt).getTime();
  return Number.isFinite(exp) && exp > nowMs;
}

function packageFromCatalogue(
  catalogue: ProductCatalogueV2,
  planId: PlanId,
): ActivePurchase | null {
  const product = catalogue.products.find(
    (x) => x.kind === 'package' && x.packageId === planId,
  );
  if (!product?.limits) return null;
  return {
    purchaseId: `synthetic_${planId}`,
    productId: product.productId,
    kind: 'package',
    packageId: planId,
    billingModel:
      planId === 'free'
        ? 'FREE_FOREVER'
        : (product.prices.oneTime?.billingModel ?? 'ONE_TIME_FIXED_TERM'),
    catalogueVersion: catalogue.version,
    features: [...product.features],
    limits: { ...product.limits },
    status: 'active',
    activatedAt: new Date(0).toISOString(),
    expiresAt: planId === 'free' ? null : undefined,
    source: 'composed',
  };
}

/**
 * Build synthetic purchases from legacy profile.entitlementSnapshot / plan
 * when KalvettuBilling rows are absent — preserves grandfathered access.
 */
export function purchasesFromProfile(
  profile: ProfileRecord,
  catalogue: ProductCatalogueV2,
): ActivePurchase[] {
  const snap = profile.entitlementSnapshot as unknown as
    | EntitlementSnapshot
    | undefined;
  if (snap?.features?.length && snap.limits) {
    const planId = (snap.planId as PlanId) || 'free';
    return [
      {
        purchaseId: `profile_snapshot_${profile.profileId}`,
        productId: snap.productId ?? `pkg_${planId}`,
        kind: 'package',
        packageId: planId,
        billingModel:
          snap.billingModel ??
          (planId === 'free' ? 'FREE_FOREVER' : 'ONE_TIME_FIXED_TERM'),
        catalogueVersion: snap.catalogueVersion || catalogue.version,
        features: [...snap.features] as FeatureKey[],
        limits: { ...snap.limits } as PlanLimits,
        status: 'active',
        activatedAt:
          profile.hostingActivatedAt ??
          snap.grantedAt ??
          profile.createdAt ??
          new Date().toISOString(),
        expiresAt:
          planId === 'free' || snap.source === 'grandfather'
            ? profile.hostingExpiresAt ?? null
            : profile.hostingExpiresAt ?? null,
        source:
          snap.source === 'grandfather' ||
          snap.source === 'complimentary' ||
          snap.source === 'purchase' ||
          snap.source === 'free_signup'
            ? snap.source
            : 'profile_snapshot',
        priceMinor: snap.priceMinor,
        reason: snap.reason,
      },
    ];
  }

  const unpaidStripePlan =
    profile.planStatus === 'pending_payment' &&
    profile.paymentMethod === 'stripe' &&
    profile.plan != null &&
    profile.plan !== 'free' &&
    !profile.planActivatedAt &&
    !profile.grandfathered;
  const explicitFree = profile.plan === 'free' || unpaidStripePlan;
  if (explicitFree) {
    const free = packageFromCatalogue(catalogue, 'free');
    return free
      ? [
          {
            ...free,
            purchaseId: `free_signup_${profile.profileId}`,
            source: 'free_signup',
            activatedAt: profile.createdAt ?? new Date().toISOString(),
            expiresAt: null,
          },
        ]
      : [];
  }

  // Existing memorials without plan/snapshot → grandfather Kalvettu (approved).
  let planId: PlanId =
    profile.plan === 'family' ||
    profile.plan === 'kalvettu' ||
    profile.plan === 'legacy'
      ? profile.plan
      : 'kalvettu';
  if (
    planId === 'legacy' &&
    !catalogue.featureFlags.legacyPlanEnabled
  ) {
    planId = 'kalvettu';
  }
  const pkg = packageFromCatalogue(catalogue, planId);
  if (!pkg) return [];
  return [
    {
      ...pkg,
      purchaseId: `implicit_grandfather_${profile.profileId}`,
      source: 'grandfather',
      activatedAt:
        profile.planActivatedAt ?? profile.createdAt ?? new Date().toISOString(),
      expiresAt: null,
      reason: 'Implicit grandfather until migration applied',
    },
  ];
}

export function composeEntitlements(input: {
  memorialId: string;
  profile: ProfileRecord;
  catalogue: ProductCatalogueV2;
  purchases: ActivePurchase[];
  nowMs?: number;
}): EffectiveEntitlements {
  const { memorialId, profile, catalogue } = input;
  const nowMs = input.nowMs ?? Date.now();

  const fromTable = input.purchases.filter((p) => isPurchaseActive(p, nowMs));
  const purchases =
    fromTable.length > 0
      ? fromTable
      : purchasesFromProfile(profile, catalogue).filter((p) =>
          isPurchaseActive(
            {
              ...p,
              // Open-ended grandfather / free: treat missing expiry as active
              expiresAt: p.expiresAt === undefined ? null : p.expiresAt,
            },
            nowMs,
          ),
        );

  const featureSet = new Set<FeatureKey>(FREE_FEATURES);
  let limits: PlanLimits = { ...FREE_LIMITS };
  let planId: PlanId = 'free';
  let billingModel: BillingModel = 'FREE_FOREVER';
  let hostingActivatedAt: string | undefined;
  let hostingExpiresAt: string | undefined;
  let grandfathered = false;
  let primaryPackage: ActivePurchase | undefined;
  const activeAddOns: ActivePurchase[] = [];

  const packagePurchases = purchases.filter((p) => p.kind === 'package');
  const standalonePurchases = purchases.filter((p) => p.kind === 'standalone');

  for (const p of packagePurchases) {
    const pkgId = p.packageId ?? 'free';
    if (!primaryPackage || PLAN_RANK[pkgId] > PLAN_RANK[primaryPackage.packageId ?? 'free']) {
      primaryPackage = p;
    }
    planId = maxPlanId(planId, pkgId);
    for (const f of p.features) featureSet.add(f);
    const livePackage = catalogue.products.find(
      (x) => x.kind === 'package' && x.packageId === pkgId,
    );
    if (livePackage) {
      // Expanding a live package grants the new features to current holders.
      for (const f of livePackage.features) featureSet.add(f);
    }
    if (p.limits) {
      // Highest package replaces Free base via max merge
      limits = mergeLimitsMax(limits, p.limits);
    }
    if (p.source === 'grandfather') grandfathered = true;
    if (!hostingActivatedAt || p.activatedAt < hostingActivatedAt) {
      hostingActivatedAt = p.activatedAt;
    }
    if (pkgId !== 'free' && p.expiresAt) {
      if (
        !hostingExpiresAt ||
        new Date(p.expiresAt) > new Date(hostingExpiresAt)
      ) {
        hostingExpiresAt = p.expiresAt;
      }
    }
    if (p.billingModel) billingModel = p.billingModel;
  }

  for (const p of standalonePurchases) {
    activeAddOns.push(p);
    for (const f of p.features) featureSet.add(f);
    limits = applyLimitDelta(limits, p.limitDelta);
    // Standalone full limits object (rare) — max merge
    if (p.limits) limits = mergeLimitsMax(limits, p.limits);
  }

  if (profile.grandfathered) grandfathered = true;

  // Profile override for hosting status when set (grace/recovery Build 5)
  let hostingStatus: HostingStatus =
    (profile.hostingStatus as HostingStatus | undefined) ?? 'ACTIVE';
  if (!profile.hostingStatus && hostingExpiresAt) {
    const exp = new Date(hostingExpiresAt).getTime();
    if (Number.isFinite(exp) && exp < nowMs) {
      hostingStatus = 'READ_ONLY';
    }
  }
  if (planId === 'free' && !hostingExpiresAt) {
    hostingStatus = 'ACTIVE';
  }

  const features = [...featureSet];
  const snapshot: EntitlementSnapshot = {
    planId,
    catalogueVersion: primaryPackage?.catalogueVersion ?? catalogue.version,
    currency: 'USD',
    priceMinor: primaryPackage?.priceMinor ?? 0,
    hostingYears: 0,
    limits: { ...limits },
    features: [...features],
    source: primaryPackage?.source === 'profile_snapshot'
      ? 'composed'
      : (primaryPackage?.source as EntitlementSnapshot['source']) ?? 'composed',
    grantedAt:
      hostingActivatedAt ??
      primaryPackage?.activatedAt ??
      profile.createdAt ??
      new Date(nowMs).toISOString(),
    reason: primaryPackage?.reason,
    billingModel,
    productId: primaryPackage?.productId,
  };

  return {
    memorialId,
    planId,
    planStatus: profile.planStatus ?? 'active',
    catalogueVersion: snapshot.catalogueVersion,
    billingModel,
    hostingStatus,
    hostingActivatedAt:
      hostingActivatedAt ?? profile.hostingActivatedAt ?? snapshot.grantedAt,
    hostingExpiresAt:
      planId === 'free' ? undefined : hostingExpiresAt ?? profile.hostingExpiresAt,
    grandfathered,
    snapshot,
    features,
    limits,
    activePurchases: purchases,
    activeAddOns,
    featureFlags: catalogue.featureFlags,
  };
}

export function productAlreadyIncluded(
  ent: EffectiveEntitlements,
  productFeatures: FeatureKey[],
): boolean {
  if (productFeatures.length === 0) return false;
  return productFeatures.every((f) => ent.features.includes(f));
}
