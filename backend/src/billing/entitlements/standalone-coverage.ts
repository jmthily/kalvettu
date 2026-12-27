import type {
  CatalogueProduct,
  FeatureKey,
} from '../catalogue/product-catalogue.v2';

export type StandaloneCoverageReason =
  | 'included_in_package'
  | 'already_purchased'
  | 'available'
  | 'coming_soon'
  | 'inactive';

export type StandaloneCoverageItem = {
  productId: string;
  nameEn: string;
  nameTa: string;
  priceMinor: number;
  included: boolean;
  payable: boolean;
  reason: StandaloneCoverageReason;
};

function standalonePrice(product: CatalogueProduct): number {
  return product.prices.oneTime?.priceMinor ?? 0;
}

/** Extra storage, tree add-ons, assisted, and quoted physical work are never treated as already included. */
export function isAlwaysPayableStandalone(product: CatalogueProduct): boolean {
  if (product.kind !== 'standalone') return false;
  if (product.quoteOnly || product.comingSoon) return false;
  if (product.features.length > 0) return false;
  return true;
}

/** Package `events` also covers the 31st-day and anniversary invitation standalones. */
export function featuresSatisfyStandalone(
  productFeatures: FeatureKey[],
  ownedFeatures: FeatureKey[],
): boolean {
  if (productFeatures.length === 0) return false;
  return productFeatures.every((feature) => {
    if (ownedFeatures.includes(feature)) return true;
    if (
      (feature === 'day31Invitation' || feature === 'anniversaryInvitation') &&
      ownedFeatures.includes('events')
    ) {
      return true;
    }
    return false;
  });
}

/**
 * True when the memorial already has every feature this standalone sells.
 * Extra storage add-ons are never treated as already included.
 */
export function memorialAlreadyHasStandalone(
  product: CatalogueProduct,
  ownedFeatures: FeatureKey[],
): boolean {
  if (product.kind !== 'standalone') return false;
  if (isAlwaysPayableStandalone(product)) return false;
  if (product.features.length === 0) return false;
  return featuresSatisfyStandalone(product.features, ownedFeatures);
}

export function coverageForStandalone(
  product: CatalogueProduct,
  ownedFeatures: FeatureKey[],
  packageFeatures: FeatureKey[],
): StandaloneCoverageItem {
  const priceMinor = standalonePrice(product);
  const alreadyHas = memorialAlreadyHasStandalone(product, ownedFeatures);
  if (alreadyHas) {
    const fromPackage = featuresSatisfyStandalone(
      product.features,
      packageFeatures,
    );
    return {
      productId: product.productId,
      nameEn: product.nameEn,
      nameTa: product.nameTa,
      priceMinor,
      included: true,
      payable: false,
      reason: fromPackage ? 'included_in_package' : 'already_purchased',
    };
  }
  if (product.comingSoon) {
    return {
      productId: product.productId,
      nameEn: product.nameEn,
      nameTa: product.nameTa,
      priceMinor,
      included: false,
      payable: false,
      reason: 'coming_soon',
    };
  }
  if (!product.active) {
    return {
      productId: product.productId,
      nameEn: product.nameEn,
      nameTa: product.nameTa,
      priceMinor,
      included: false,
      payable: false,
      reason: 'inactive',
    };
  }

  return {
    productId: product.productId,
    nameEn: product.nameEn,
    nameTa: product.nameTa,
    priceMinor,
    included: false,
    payable: true,
    reason: 'available',
  };
}

export function listStandaloneCoverage(
  standalones: CatalogueProduct[],
  ownedFeatures: FeatureKey[],
  packageFeatures: FeatureKey[],
): StandaloneCoverageItem[] {
  return standalones.map((product) =>
    coverageForStandalone(product, ownedFeatures, packageFeatures),
  );
}

export type StandaloneCheckoutPreview = {
  payable: StandaloneCoverageItem[];
  blocked: StandaloneCoverageItem[];
  payableTotalMinor: number;
};

export function previewStandaloneCheckout(
  standalones: CatalogueProduct[],
  productIds: string[],
  ownedFeatures: FeatureKey[],
  packageFeatures: FeatureKey[],
): StandaloneCheckoutPreview {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  const payable: StandaloneCoverageItem[] = [];
  const blocked: StandaloneCoverageItem[] = [];

  for (const id of uniqueIds) {
    const product = standalones.find((item) => item.productId === id);
    if (!product) continue;
    const coverage = coverageForStandalone(
      product,
      ownedFeatures,
      packageFeatures,
    );
    if (coverage.payable) payable.push(coverage);
    else blocked.push(coverage);
  }

  return {
    payable,
    blocked,
    payableTotalMinor: payable.reduce((sum, item) => sum + item.priceMinor, 0),
  };
}
