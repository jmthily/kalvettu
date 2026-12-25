import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { DynamoDbService } from '../../dynamodb/dynamodb.service';
import { HistoryService } from '../../history/history.service';
import { isoNow, newId } from '../../common/utils';
import type { AuthUserPayload, ProfileRecord } from '../../common/types';
import { CatalogueService } from '../catalogue/catalogue.service';
import {
  addDaysIso,
  addYearsIso,
  packagePrice,
  snapshotFromPackage,
  type BillingInterval,
  type PlanId,
} from '../catalogue/product-catalogue.v2';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PurchasesService } from '../purchases/purchases.service';
import { QuotesService } from '../quotes/quotes.service';

export type CheckoutKind = 'package' | 'standalone' | 'upgrade';

export type CreateCheckoutInput = {
  kind: CheckoutKind;
  planId?: PlanId;
  billingInterval?: BillingInterval;
  productIds?: string[];
  quoteId?: string;
};

type CheckoutMetadata = {
  memorialId: string;
  purchaseRef: string;
  kind: CheckoutKind;
  planId?: string;
  billingInterval?: string;
  productIds?: string;
  quoteId?: string;
  amountMinor: string;
  currency: string;
  actorEmail?: string;
  actorSub?: string;
};

@Injectable()
export class StripeCheckoutService {
  private readonly logger = new Logger(StripeCheckoutService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly db: DynamoDbService,
    private readonly catalogue: CatalogueService,
    private readonly entitlements: EntitlementsService,
    private readonly purchases: PurchasesService,
    private readonly quotes: QuotesService,
    private readonly history: HistoryService,
  ) {}

  private billingTable() {
    return this.config.get<string>('dynamodb.billing') ?? 'KalvettuBilling';
  }

  private profilesTable() {
    return this.db.table('profiles');
  }

  private stripeClient(): Stripe {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    if (!key) {
      throw new ServiceUnavailableException(
        'Stripe is not configured. Add STRIPE_SECRET_KEY on the API.',
      );
    }
    return new Stripe(key);
  }

  private appPublicUrl() {
    return (
      this.config.get<string>('app.publicUrl') ?? 'http://localhost:3020'
    ).replace(/\/$/, '');
  }

  async createCheckout(
    memorialId: string,
    user: AuthUserPayload,
    input: CreateCheckoutInput,
  ) {
    const profile = await this.entitlements.getProfile(memorialId);
    const stripe = this.stripeClient();
    const purchaseRef = newId();
    const interval: BillingInterval = input.billingInterval ?? 'one_time';
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
    let amountMinor = 0;
    let planId = input.planId;
    let productIds = input.productIds ?? [];

    if (input.kind === 'package') {
      if (!planId || planId === 'free') {
        throw new BadRequestException('Choose a paid package to check out');
      }
      const product = this.catalogue.requirePackage(planId);
      if (!product.active || product.comingSoon) {
        throw new BadRequestException(`Plan not available: ${planId}`);
      }
      const price = packagePrice(product, interval);
      if (!price || price.priceMinor <= 0) {
        throw new BadRequestException(`No ${interval} price for ${planId}`);
      }
      amountMinor = price.priceMinor;
      lineItems.push(this.lineItem(product.nameEn, price.priceMinor, interval));
    } else if (input.kind === 'upgrade') {
      if (!input.quoteId) {
        throw new BadRequestException('Upgrade checkout needs a quote');
      }
      const quote = await this.quotes.getQuote(memorialId, input.quoteId);
      if (new Date(quote.expiresAt).getTime() <= Date.now()) {
        throw new BadRequestException('Upgrade quote has expired');
      }
      planId = quote.toPlan;
      amountMinor = quote.amountMinor;
      if (amountMinor <= 0) {
        await this.activateUpgrade(profile, quote.toPlan, quote.billingInterval, {
          amountMinor: 0,
          purchaseRef,
          actorEmail: user.email,
          actorSub: user.sub,
        });
        return { checkoutUrl: null, activated: true, purchaseRef };
      }
      lineItems.push(
        this.lineItem(
          `Upgrade to ${this.catalogue.requirePackage(quote.toPlan).nameEn}`,
          amountMinor,
          quote.billingInterval,
        ),
      );
    } else {
      const ent = await this.entitlements.getEffectiveEntitlements(profile);
      const preview = this.entitlements.previewStandaloneCheckout(
        ent,
        productIds,
      );
      if (preview.payable.length === 0) {
        throw new BadRequestException(
          'Those services are already included in this memorial package',
        );
      }
      productIds = preview.payable.map((item) => item.productId);
      for (const item of preview.payable) {
        const product = this.catalogue.getProduct(item.productId);
        if (!product || product.comingSoon || product.quoteOnly) {
          throw new BadRequestException(
            `Service not available: ${item.productId}`,
          );
        }
        amountMinor += item.priceMinor;
        lineItems.push(this.lineItem(item.nameEn, item.priceMinor, 'one_time'));
      }
    }

    const metadata: Record<string, string> = {
      memorialId,
      purchaseRef,
      kind: input.kind,
      billingInterval: interval,
      productIds: productIds.join(','),
      amountMinor: String(amountMinor),
      currency: 'usd',
    };
    if (planId) metadata.planId = planId;
    if (input.quoteId) metadata.quoteId = input.quoteId;
    if (user.email) metadata.actorEmail = user.email;
    if (user.sub) metadata.actorSub = user.sub;

    const session = await stripe.checkout.sessions.create({
      mode: interval === 'annual' && input.kind !== 'standalone' ? 'subscription' : 'payment',
      customer_email: user.email,
      line_items: lineItems,
      success_url: `${this.appPublicUrl()}/dashboard/memorials/${memorialId}/billing?checkout=success`,
      cancel_url: `${this.appPublicUrl()}/dashboard/memorials/${memorialId}/billing?checkout=cancel`,
      metadata,
      payment_intent_data:
        interval === 'annual' && input.kind !== 'standalone'
          ? undefined
          : { metadata },
      subscription_data:
        interval === 'annual' && input.kind !== 'standalone'
          ? { metadata }
          : undefined,
    });

    if (!session.url) {
      throw new ServiceUnavailableException('Stripe did not return a checkout URL');
    }

    await this.purchases.putPurchase({
      memorialId,
      sk: `CHECKOUT#${purchaseRef}`,
      type: 'checkout_session',
      purchaseRef,
      sessionId: session.id,
      kind: input.kind,
      planId,
      productIds,
      amountMinor,
      currency: 'USD',
      status: 'open',
      createdAt: isoNow(),
    });

    return {
      checkoutUrl: session.url,
      sessionId: session.id,
      purchaseRef,
      amountMinor,
      currency: 'USD',
    };
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) {
      throw new ServiceUnavailableException(
        'Stripe webhook secret is not configured',
      );
    }
    if (!signature) {
      throw new BadRequestException('Missing Stripe signature');
    }

    const stripe = this.stripeClient();
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch (err) {
      throw new BadRequestException(
        `Invalid Stripe signature: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    }

    const existing = await this.db.get(this.billingTable(), {
      memorialId: `WH#${event.id}`,
      sk: 'META',
    });
    if (existing) {
      return { received: true, duplicate: true };
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      await this.fulfillCheckoutSession(session);
    }

    await this.db.put(this.billingTable(), {
      memorialId: `WH#${event.id}`,
      sk: 'META',
      type: 'webhook',
      eventId: event.id,
      eventType: event.type,
      createdAt: isoNow(),
    });

    return { received: true };
  }

  private lineItem(
    name: string,
    amountMinor: number,
    interval: BillingInterval,
  ): Stripe.Checkout.SessionCreateParams.LineItem {
    return {
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: amountMinor,
        product_data: { name },
        ...(interval === 'annual'
          ? { recurring: { interval: 'year' as const } }
          : {}),
      },
    };
  }

  private async fulfillCheckoutSession(session: Stripe.Checkout.Session) {
    if (session.payment_status && session.payment_status !== 'paid') {
      this.logger.warn(
        `Checkout ${session.id} completed without paid status: ${session.payment_status}`,
      );
      return;
    }

    const metadata = (session.metadata ?? {}) as Partial<CheckoutMetadata>;
    const memorialId = metadata.memorialId;
    if (!memorialId) {
      this.logger.warn(`Checkout ${session.id} missing memorialId`);
      return;
    }

    const expectedMinor = Number(metadata.amountMinor ?? 0);
    const paidMinor = session.amount_total ?? 0;
    if (expectedMinor > 0 && paidMinor !== expectedMinor) {
      this.logger.error(
        `Checkout ${session.id} amount mismatch: paid ${paidMinor}, expected ${expectedMinor}`,
      );
      return;
    }
    if ((session.currency ?? 'usd').toLowerCase() !== 'usd') {
      this.logger.error(`Checkout ${session.id} currency is not USD`);
      return;
    }

    const profile = await this.entitlements.getProfile(memorialId);
    const kind = (metadata.kind ?? 'package') as CheckoutKind;
    const purchaseRef = metadata.purchaseRef ?? newId();

    if (kind === 'standalone') {
      const productIds = (metadata.productIds ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);
      await this.activateStandalones(profile, productIds, {
        amountMinor: paidMinor,
        purchaseRef,
        actorEmail: metadata.actorEmail,
        actorSub: metadata.actorSub,
        sessionId: session.id,
      });
      return;
    }

    const planId = (metadata.planId ?? profile.plan ?? 'family') as PlanId;
    const interval = (metadata.billingInterval ?? 'one_time') as BillingInterval;
    if (kind === 'upgrade') {
      await this.activateUpgrade(profile, planId, interval, {
        amountMinor: paidMinor,
        purchaseRef,
        actorEmail: metadata.actorEmail,
        actorSub: metadata.actorSub,
        sessionId: session.id,
      });
      return;
    }

    await this.activatePackage(profile, planId, interval, {
      amountMinor: paidMinor,
      purchaseRef,
      actorEmail: metadata.actorEmail,
      actorSub: metadata.actorSub,
      sessionId: session.id,
    });
  }

  private async activatePackage(
    profile: ProfileRecord,
    planId: PlanId,
    interval: BillingInterval,
    payment: {
      amountMinor: number;
      purchaseRef: string;
      actorEmail?: string;
      actorSub?: string;
      sessionId?: string;
    },
  ) {
    const product = this.catalogue.requirePackage(planId);
    const now = isoNow();
    const snapshot = snapshotFromPackage(
      product,
      'purchase',
      now,
      'Stripe Checkout',
      interval,
    );
    const price = packagePrice(product, interval);
    const hostingExpiresAt =
      planId === 'free'
        ? undefined
        : addYearsIso(now, price?.hostingYears ?? 10);

    await this.purchases.putPurchase({
      memorialId: profile.profileId,
      sk: `PURCHASE#${payment.purchaseRef}`,
      type: 'purchase',
      purchaseId: payment.purchaseRef,
      productId: product.productId,
      kind: 'package',
      packageId: product.packageId,
      planId: product.packageId,
      billingModel: snapshot.billingModel,
      catalogueVersion: snapshot.catalogueVersion,
      features: snapshot.features,
      limits: snapshot.limits,
      activatedAt: now,
      expiresAt: hostingExpiresAt ?? null,
      status: 'active',
      source: 'purchase',
      priceMinor: payment.amountMinor,
      stripeSessionId: payment.sessionId,
      createdAt: now,
    });

    await this.db.update(this.profilesTable(), { profileId: profile.profileId }, {
      plan: product.packageId,
      planStatus: 'active',
      paymentMethod: 'stripe',
      billingInterval: interval,
      planCatalogueVersion: snapshot.catalogueVersion,
      entitlementSnapshot: snapshot as unknown as Record<string, unknown>,
      hostingStatus: 'ACTIVE',
      hostingActivatedAt: now,
      hostingExpiresAt,
      grandfathered: false,
      planActivatedAt: now,
      planSelectedAt: profile.planSelectedAt ?? now,
      updatedAt: now,
    });

    await this.history.record({
      memorialId: profile.profileId,
      actorEmail: payment.actorEmail ?? 'stripe',
      actorSub: payment.actorSub ?? 'stripe',
      action: 'billing.stripe_package',
      entity: 'billing',
      entityId: payment.purchaseRef,
      summary: `Stripe payment activated ${product.packageId}`,
      detail: {
        purchaseRef: payment.purchaseRef,
        amountMinor: payment.amountMinor,
        sessionId: payment.sessionId,
      },
    });
  }

  private async activateUpgrade(
    profile: ProfileRecord,
    planId: PlanId,
    interval: BillingInterval,
    payment: {
      amountMinor: number;
      purchaseRef: string;
      actorEmail?: string;
      actorSub?: string;
      sessionId?: string;
    },
  ) {
    await this.activatePackage(profile, planId, interval, payment);
  }

  private async activateStandalones(
    profile: ProfileRecord,
    productIds: string[],
    payment: {
      amountMinor: number;
      purchaseRef: string;
      actorEmail?: string;
      actorSub?: string;
      sessionId?: string;
    },
  ) {
    const now = isoNow();
    for (const productId of productIds) {
      const product = this.catalogue.getProduct(productId);
      if (!product || product.kind !== 'standalone') continue;
      const purchaseId = `${payment.purchaseRef}-${productId}`;
      const validityDays = product.prices.oneTime?.validityDays;
      await this.purchases.putPurchase({
        memorialId: profile.profileId,
        sk: `PURCHASE#${purchaseId}`,
        type: 'standalone',
        purchaseId,
        productId,
        kind: 'standalone',
        billingModel: product.prices.oneTime?.billingModel ?? 'ONE_TIME_SERVICE',
        catalogueVersion: this.catalogue.getCatalogue().version,
        features: product.features,
        limitDelta: product.limitDelta,
        activatedAt: now,
        expiresAt: validityDays ? addDaysIso(now, validityDays) : null,
        status: 'active',
        source: 'purchase',
        priceMinor: product.prices.oneTime?.priceMinor ?? 0,
        stripeSessionId: payment.sessionId,
        createdAt: now,
      });
    }

    await this.history.record({
      memorialId: profile.profileId,
      actorEmail: payment.actorEmail ?? 'stripe',
      actorSub: payment.actorSub ?? 'stripe',
      action: 'billing.stripe_standalone',
      entity: 'billing',
      entityId: payment.purchaseRef,
      summary: `Stripe payment activated ${productIds.join(', ')}`,
      detail: {
        purchaseRef: payment.purchaseRef,
        productIds,
        amountMinor: payment.amountMinor,
        sessionId: payment.sessionId,
      },
    });
  }
}
