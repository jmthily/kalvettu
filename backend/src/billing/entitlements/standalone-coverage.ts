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

/** Extra storage and assisted services stay payable even when a package has base limits. */
export function isAlwaysPayableStandalone(product: CatalogueProduct): boolean {
  if (product.kind !== 'standalone') return false;
  if (product.features.length > 0) return false;
  return true;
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
  return product.features.every((feature) => ownedFeatures.includes(feature));
}

export function coverageForStandalone(
  product: CatalogueProduct,
  ownedFeatures: FeatureKey[],
  packageFeatures: FeatureKey[],
): StandaloneCoverageItem {
  const priceMinor = standalonePrice(product);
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

  const alreadyHas = memorialAlreadyHasStandalone(product, ownedFeatures);
  if (!alreadyHas) {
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

  const fromPackage = product.features.every((feature) =>
    packageFeatures.includes(feature),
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
