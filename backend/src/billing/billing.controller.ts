import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { CatalogueService } from './catalogue/catalogue.service';
import { EntitlementsService } from './entitlements/entitlements.service';
import { GrantsService } from './grants/grants.service';
import { GrandfatherService } from './migration/grandfather.service';
import { QuotesService } from './quotes/quotes.service';
import { RecommendationsService } from './recommendations/recommendations.service';
import {
  ComplimentaryGrantDto,
  CreateCheckoutDto,
  CreateUpgradeQuoteDto,
  GrandfatherMigrationDto,
  PackageRecommendationDto,
  StandaloneCheckoutDto,
} from './dto/billing.dto';
import { StripeCheckoutService } from './stripe/stripe-checkout.service';
import type { CatalogueProduct } from './catalogue/product-catalogue.v2';

function publicProduct(p: CatalogueProduct) {
  return {
    productId: p.productId,
    kind: p.kind,
    packageId: p.packageId,
    nameEn: p.nameEn,
    nameTa: p.nameTa,
    descriptionEn: p.descriptionEn,
    descriptionTa: p.descriptionTa,
    currency: p.currency,
    billingModels: p.billingModels,
    prices: p.prices,
    limits: p.limits,
    limitDelta: p.limitDelta,
    features: p.features,
    active: p.active,
    comingSoon: p.comingSoon ?? false,
    priceFrom: p.priceFrom ?? false,
    quoteOnly: p.quoteOnly ?? false,
    recommended: p.recommended ?? false,
    displayOrder: p.displayOrder,
  };
}

@Controller('billing')
export class BillingController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly entitlements: EntitlementsService,
    private readonly grants: GrantsService,
    private readonly grandfather: GrandfatherService,
    private readonly quotes: QuotesService,
    private readonly recommendations: RecommendationsService,
    private readonly stripeCheckout: StripeCheckoutService,
  ) {}

  /** Stripe sends payment confirmation here. No user auth — signature only. */
  @Post('webhook')
  stripeWebhook(
    @Req() req: { rawBody?: Buffer },
    @Headers('stripe-signature') signature?: string,
  ) {
    const rawBody = req.rawBody;
    if (!rawBody) {
      throw new BadRequestException('Stripe webhook requires the raw request body');
    }
    return this.stripeCheckout.handleWebhook(rawBody, signature);
  }

  @Post('memorials/:id/checkout')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  createCheckout(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserPayload,
    @Body() body: CreateCheckoutDto,
  ) {
    return this.stripeCheckout.createCheckout(id, user, body);
  }

  /** Public catalogue for pricing UI (no secrets). */
  @Get('catalogue')
  getCatalogue() {
    const cat = this.catalogue.getCatalogue();
    const packages = this.catalogue.listPublicPackages();
    return {
      version: cat.version,
      effectiveDate: cat.effectiveDate,
      currency: cat.currency,
      featureFlags: cat.featureFlags,
      lifecycle: cat.lifecycle,
      products: cat.products.map(publicProduct),
      plans: packages.map((p) => ({
        ...publicProduct(p),
        id: p.packageId,
        /** Convenience: one-time price for legacy clients. */
        priceMinor: p.prices.oneTime?.priceMinor ?? 0,
        hostingYears: p.prices.oneTime?.hostingYears ?? 0,
        annualPriceMinor: p.prices.annual?.priceMinor,
        oneTimePriceMinor: p.prices.oneTime?.priceMinor,
      })),
      standalones: this.catalogue.listPublicStandalones().map(publicProduct),
    };
  }

  /** Public basket check: recommend a package when it is better value. */
  @Post('recommendations/package')
  recommendPackage(@Body() body: PackageRecommendationDto) {
    return this.recommendations.recommendPublic(
      body.productIds ?? [],
      body.billingInterval,
    );
  }

  @Post('memorials/:id/recommendations/package')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  recommendPackageForMemorial(
    @Param('id') id: string,
    @Body() body: PackageRecommendationDto,
  ) {
    return this.recommendations.recommendForMemorial(
      id,
      body.productIds ?? [],
      body.billingInterval,
    );
  }

  @Get('memorials/:id/entitlements')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  async getMemorialEntitlements(@Param('id') id: string) {
    const ent = await this.entitlements.getEffectiveEntitlementsById(id);
    const upgradeOptions = await this.quotes.listUpgradeQuotes(id, 'one_time');
    const upgradeOptionsAnnual = await this.quotes.listUpgradeQuotes(
      id,
      'annual',
    );
    return {
      ...ent,
      availableUpgrades: this.entitlements.getAvailableUpgrades(ent),
      upgradeOptions,
      upgradeOptionsAnnual,
      storageAllowanceBytes: this.entitlements.getStorageAllowance(ent),
      standaloneCoverage: this.entitlements.listStandaloneCoverage(ent),
    };
  }

  /**
   * Prepare a standalone payment: drop services already in the package
   * or already purchased, and charge only the remainder.
   */
  @Post('memorials/:id/standalones/prepare')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  async prepareStandaloneCheckout(
    @Param('id') id: string,
    @Body() body: StandaloneCheckoutDto,
  ) {
    const ent = await this.entitlements.getEffectiveEntitlementsById(id);
    return this.entitlements.previewStandaloneCheckout(
      ent,
      body.productIds ?? [],
    );
  }

  @Post('memorials/:id/quotes/upgrade')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  async createUpgradeQuote(
    @Param('id') id: string,
    @Body() body: CreateUpgradeQuoteDto,
  ) {
    return this.quotes.createUpgradeQuote(
      id,
      body.toPlan,
      body.billingInterval ?? 'one_time',
    );
  }

  @Post('memorials/:id/grants/complimentary')
  @UseGuards(AdminAuthGuard)
  async grantComplimentary(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserPayload,
    @Body() body: ComplimentaryGrantDto,
  ) {
    return this.grants.grantComplimentary(id, user, body);
  }

  @Post('migrations/grandfather')
  @UseGuards(AdminAuthGuard)
  async grandfatherMigration(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: GrandfatherMigrationDto,
  ) {
    const dryRun = body.dryRun !== false;
    if (dryRun) return this.grandfather.dryRun(user);
    return this.grandfather.apply(user);
  }
}
