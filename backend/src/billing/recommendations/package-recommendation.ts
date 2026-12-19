import {
  PLAN_RANK,
  packagePrice,
  type BillingInterval,
  type CatalogueProduct,
  type FeatureKey,
  type PlanId,
  type PlanLimits,
  type ProductCatalogueV2,
} from '../catalogue/product-catalogue.v2';

export type RecommendationContext = {
  /** Memorial plan already owned; only higher packages are suggested. */
  currentPlanId?: PlanId;
  /** Features already granted by package, standalones, or grants. */
  ownedFeatures?: FeatureKey[];
  /** Limits already granted; used so storage add-ons are not “covered” too loosely. */
  ownedLimits?: Partial<PlanLimits>;
  /** Preferred billing interval from the UI toggle. */
  preferredInterval?: BillingInterval;
};

export type PackageRecommendation = {
  packageId: PlanId;
  productId: string;
  nameEn: string;
  nameTa: string;
  billingInterval: BillingInterval;
  priceMinor: number;
  hostingYears: number;
  savingsMinor: number;
  extras: {
    familyTreeMembers: number;
    extraAdmins: number;
    storageBytes: number;
    galleryPhotos: number;
    hostingYears: number;
  };
};

export type PackageRecommendationResult = {
  standaloneTotalMinor: number;
  selected: Array<{
    productId: string;
    nameEn: string;
    nameTa: string;
    priceMinor: number;
  }>;
  ignoredProductIds: string[];
  alreadyCoveredProductIds: string[];
  recommendation: PackageRecommendation | null;
  alternatives: PackageRecommendation[];
};

function standalonePrice(product: CatalogueProduct): number {
  return product.prices.oneTime?.priceMinor ?? 0;
}

function packageHasFeature(
  pkg: CatalogueProduct,
  feature: FeatureKey,
): boolean {
  return pkg.features.includes(feature);
}

/** True when the package includes every feature and limit the standalone sells. */
export function packageCoversStandalone(
  pkg: CatalogueProduct,
  standalone: CatalogueProduct,
): boolean {
  if (pkg.kind !== 'package' || standalone.kind !== 'standalone') return false;
  for (const feature of standalone.features) {
    if (!packageHasFeature(pkg, feature)) return false;
  }

  const delta = standalone.limitDelta;
  if (!delta) return standalone.features.length > 0;

  const limits = pkg.limits;
  if (!limits) return false;

  if (
    delta.storageBytes != null &&
    limits.storageBytes < delta.storageBytes
  ) {
    return false;
  }
  if (
    delta.galleryPhotos != null &&
    limits.galleryPhotos < delta.galleryPhotos
  ) {
    return false;
  }
  if (
    delta.tributeImages != null &&
    limits.tributeImages < delta.tributeImages
  ) {
    return false;
  }
  if (
    delta.familyTreeMembers != null &&
    limits.familyTreeMembers < delta.familyTreeMembers
  ) {
    return false;
  }
  if (delta.extraAdmins != null && limits.extraAdmins < delta.extraAdmins) {
    return false;
  }
  if (
    delta.memorialSlots != null &&
    limits.memorialSlots < delta.memorialSlots
  ) {
    return false;
  }

  // Assisted / ops services have no features or limits a package can replace.
  if (standalone.features.length === 0 && Object.keys(delta).length === 0) {
    return false;
  }
  if (standalone.features.length === 0 && !delta.storageBytes && !delta.memorialSlots) {
    return false;
  }
  return true;
}

function alreadyOwned(
  standalone: CatalogueProduct,
  ownedFeatures: FeatureKey[],
  ownedLimits?: Partial<PlanLimits>,
): boolean {
  const featuresCovered = standalone.features.every((f) =>
    ownedFeatures.includes(f),
  );
  if (!featuresCovered) return false;

  const delta = standalone.limitDelta;
  if (!delta) return standalone.features.length > 0;

  if (
    delta.storageBytes != null &&
    (ownedLimits?.storageBytes ?? 0) < delta.storageBytes
  ) {
    return false;
  }
  if (
    delta.galleryPhotos != null &&
    (ownedLimits?.galleryPhotos ?? 0) < delta.galleryPhotos
  ) {
    return false;
  }
  if (standalone.features.length === 0 && delta.storageBytes) {
    return (ownedLimits?.storageBytes ?? 0) >= delta.storageBytes;
  }
  return standalone.features.length > 0;
}

function extrasFor(pkg: CatalogueProduct, hostingYears: number) {
  const limits = pkg.limits;
  return {
    familyTreeMembers: limits?.familyTreeMembers ?? 0,
    extraAdmins: limits?.extraAdmins ?? 0,
    storageBytes: limits?.storageBytes ?? 0,
    galleryPhotos: limits?.galleryPhotos ?? 0,
    hostingYears,
  };
}

function betterCandidate(
  next: PackageRecommendation,
  current: PackageRecommendation | null,
  preferred?: BillingInterval,
): boolean {
  if (!current) return true;
  if (next.savingsMinor !== current.savingsMinor) {
    return next.savingsMinor > current.savingsMinor;
  }
  if (preferred && next.billingInterval !== current.billingInterval) {
    return next.billingInterval === preferred;
  }
  if (next.priceMinor !== current.priceMinor) {
    return next.priceMinor < current.priceMinor;
  }
  return PLAN_RANK[next.packageId] < PLAN_RANK[current.packageId];
}

/**
 * Recommend a package when it covers every selected standalone and costs
 * no more than buying those services separately.
 */
export function recommendPackageForStandalones(
  catalogue: ProductCatalogueV2,
  productIds: string[],
  context: RecommendationContext = {},
): PackageRecommendationResult {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  const ignoredProductIds: string[] = [];
  const alreadyCoveredProductIds: string[] = [];
  const selectedProducts: CatalogueProduct[] = [];
  const ownedFeatures = context.ownedFeatures ?? [];
  const currentRank = PLAN_RANK[context.currentPlanId ?? 'free'];

  for (const id of uniqueIds) {
    const product = catalogue.products.find((p) => p.productId === id);
    if (
      !product ||
      product.kind !== 'standalone' ||
      !product.active ||
      product.comingSoon
    ) {
      ignoredProductIds.push(id);
      continue;
    }
    if (alreadyOwned(product, ownedFeatures, context.ownedLimits)) {
      alreadyCoveredProductIds.push(id);
      continue;
    }
    selectedProducts.push(product);
  }

  const selected = selectedProducts.map((p) => ({
    productId: p.productId,
    nameEn: p.nameEn,
    nameTa: p.nameTa,
    priceMinor: standalonePrice(p),
  }));
  const standaloneTotalMinor = selected.reduce((sum, p) => sum + p.priceMinor, 0);

  const empty: PackageRecommendationResult = {
    standaloneTotalMinor,
    selected,
    ignoredProductIds,
    alreadyCoveredProductIds,
    recommendation: null,
    alternatives: [],
  };

  if (selectedProducts.length === 0 || standaloneTotalMinor <= 0) {
    return empty;
  }

  const candidates: PackageRecommendation[] = [];
  const packages = catalogue.products.filter(
    (p) =>
      p.kind === 'package' &&
      p.active &&
      !p.comingSoon &&
      p.packageId &&
      p.packageId !== 'free' &&
      PLAN_RANK[p.packageId] > currentRank,
  );

  for (const pkg of packages) {
    const coversAll = selectedProducts.every((s) =>
      packageCoversStandalone(pkg, s),
    );
    if (!coversAll) continue;

    const intervals: BillingInterval[] = [];
    if (pkg.billingModels.includes('ANNUAL_SUBSCRIPTION')) {
      intervals.push('annual');
    }
    if (pkg.billingModels.includes('ONE_TIME_FIXED_TERM')) {
      intervals.push('one_time');
    }
    for (const interval of intervals) {
      const price = packagePrice(pkg, interval);
      if (!price || price.priceMinor <= 0) continue;
      if (price.priceMinor > standaloneTotalMinor) continue;
      candidates.push({
        packageId: pkg.packageId!,
        productId: pkg.productId,
        nameEn: pkg.nameEn,
        nameTa: pkg.nameTa,
        billingInterval: interval,
        priceMinor: price.priceMinor,
        hostingYears: price.hostingYears ?? (interval === 'annual' ? 1 : 0),
        savingsMinor: standaloneTotalMinor - price.priceMinor,
        extras: extrasFor(pkg, price.hostingYears ?? 0),
      });
    }
  }

  if (candidates.length === 0) return empty;

  let best: PackageRecommendation | null = null;
  for (const candidate of candidates) {
    if (betterCandidate(candidate, best, context.preferredInterval)) {
      best = candidate;
    }
  }

  const alternatives = candidates
    .filter(
      (c) =>
        !(
          c.packageId === best!.packageId &&
          c.billingInterval === best!.billingInterval
        ),
    )
    .sort((a, b) => b.savingsMinor - a.savingsMinor || a.priceMinor - b.priceMinor);

  return {
    standaloneTotalMinor,
    selected,
    ignoredProductIds,
    alreadyCoveredProductIds,
    recommendation: best,
    alternatives,
  };
}
