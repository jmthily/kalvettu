import { Injectable } from '@nestjs/common';
import { CatalogueService } from '../catalogue/catalogue.service';
import type { BillingInterval, PlanId } from '../catalogue/product-catalogue.v2';
import { EntitlementsService } from '../entitlements/entitlements.service';
import {
  recommendPackageForStandalones,
  type PackageRecommendationResult,
} from './package-recommendation';

@Injectable()
export class RecommendationsService {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly entitlements: EntitlementsService,
  ) {}

  recommendPublic(
    productIds: string[],
    preferredInterval?: BillingInterval,
  ): PackageRecommendationResult {
    return recommendPackageForStandalones(
      this.catalogue.getCatalogue(),
      productIds,
      { preferredInterval },
    );
  }

  async recommendForMemorial(
    memorialId: string,
    productIds: string[],
    preferredInterval?: BillingInterval,
  ): Promise<PackageRecommendationResult> {
    const ent =
      await this.entitlements.getEffectiveEntitlementsById(memorialId);
    const ids =
      productIds.length > 0
        ? productIds
        : (ent.activeAddOns ?? []).map((p) => p.productId);
    return recommendPackageForStandalones(
      this.catalogue.getCatalogue(),
      ids,
      {
        currentPlanId: ent.planId as PlanId,
        ownedFeatures: ent.features,
        ownedLimits: ent.limits,
        preferredInterval,
      },
    );
  }
}
