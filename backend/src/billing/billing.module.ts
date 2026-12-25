import { Global, Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { HistoryModule } from '../history/history.module';
import { GuardsModule } from '../common/guards/guards.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { BillingController } from './billing.controller';
import { CatalogueService } from './catalogue/catalogue.service';
import { EntitlementsService } from './entitlements/entitlements.service';
import { GrantsService } from './grants/grants.service';
import { GrandfatherService } from './migration/grandfather.service';
import { QuotesService } from './quotes/quotes.service';
import { PurchasesService } from './purchases/purchases.service';
import { RecommendationsService } from './recommendations/recommendations.service';
import { StripeCheckoutService } from './stripe/stripe-checkout.service';

@Global()
@Module({
  imports: [
    forwardRef(() => AuthModule),
    forwardRef(() => ProfilesModule),
    HistoryModule,
    GuardsModule,
  ],
  controllers: [BillingController],
  providers: [
    CatalogueService,
    PurchasesService,
    EntitlementsService,
    GrantsService,
    GrandfatherService,
    QuotesService,
    RecommendationsService,
    StripeCheckoutService,
  ],
  exports: [
    CatalogueService,
    PurchasesService,
    EntitlementsService,
    GrantsService,
    QuotesService,
    RecommendationsService,
    StripeCheckoutService,
  ],
})
export class BillingModule {}
