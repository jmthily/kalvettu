import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PRODUCT_CATALOGUE_V2,
  getPackageProduct,
  getProduct,
  type CatalogueProduct,
  type PlanId,
  type ProductCatalogueV2,
} from './product-catalogue.v2';

@Injectable()
export class CatalogueService {
  constructor(private readonly config: ConfigService) {}

  getCatalogue(): ProductCatalogueV2 {
    const legacyEnabled =
      this.config.get<string>('billing.legacyPlanEnabled') === 'true' ||
      PRODUCT_CATALOGUE_V2.featureFlags.legacyPlanEnabled;
    const stripeEnabled =
      this.config.get<string>('billing.stripeCheckoutEnabled') === 'true' ||
      PRODUCT_CATALOGUE_V2.featureFlags.stripeCheckoutEnabled;

    const products = PRODUCT_CATALOGUE_V2.products.map((p) => {
      if (p.packageId === 'legacy') {
        return {
          ...p,
          active: legacyEnabled,
          comingSoon: !legacyEnabled,
        };
      }
      if (p.productId === 'standalone_legacy_memorial') {
        return {
          ...p,
          active: legacyEnabled && p.active,
          comingSoon: !legacyEnabled || Boolean(p.comingSoon),
        };
      }
      return p;
    });

    return {
      ...PRODUCT_CATALOGUE_V2,
      featureFlags: {
        ...PRODUCT_CATALOGUE_V2.featureFlags,
        legacyPlanEnabled: legacyEnabled,
        stripeCheckoutEnabled: stripeEnabled,
      },
      products,
    };
  }

  getPackage(planId: PlanId): CatalogueProduct | undefined {
    return getPackageProduct(this.getCatalogue(), planId);
  }

  requirePackage(planId: PlanId): CatalogueProduct {
    const product = this.getPackage(planId);
    if (!product) throw new Error(`Unknown package: ${planId}`);
    return product;
  }

  getProduct(productId: string): CatalogueProduct | undefined {
    return getProduct(this.getCatalogue(), productId);
  }

  listPublicPackages(): CatalogueProduct[] {
    return this.getCatalogue()
      .products.filter(
        (p) =>
          p.kind === 'package' &&
          p.active &&
          !p.comingSoon &&
          p.packageId !== 'legacy',
      )
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }

  listPublicStandalones(): CatalogueProduct[] {
    return this.getCatalogue()
      .products.filter(
        (p) =>
          p.kind === 'standalone' && p.productId !== 'standalone_legacy_memorial',
      )
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }
}
