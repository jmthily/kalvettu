import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../../dynamodb/dynamodb.service';
import { isoNow, newId } from '../../common/utils';
import { CatalogueService } from '../catalogue/catalogue.service';
import {
  UPGRADE_QUOTE_TTL_MS,
  addYearsIso,
  packagePrice,
  type BillingInterval,
  type PlanId,
} from '../catalogue/product-catalogue.v2';
import {
  EntitlementsService,
  type EffectiveEntitlements,
} from '../entitlements/entitlements.service';

export type UpgradeQuote = {
  quoteId: string;
  memorialId: string;
  fromPlan: PlanId;
  toPlan: PlanId;
  billingInterval: BillingInterval;
  currency: 'USD';
  listPriceMinor: number;
  creditMinor: number;
  amountMinor: number;
  creditMode: 'full_within_policy' | 'proportional_remaining' | 'none';
  hostingExpiresAtProposed: string;
  expiresAt: string;
  catalogueVersion: string;
  createdAt: string;
};

@Injectable()
export class QuotesService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
    private readonly catalogue: CatalogueService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private billingTable() {
    return this.config.get<string>('dynamodb.billing') ?? 'KalvettuBilling';
  }

  /**
   * Configurable credit: full within upgradeCredit.fullCreditWithinDays of
   * activation for paid/complimentary package value; else proportional remaining.
   */
  private computeCredit(
    ent: EffectiveEntitlements,
    targetListMinor: number,
    fromListMinor: number,
  ): { creditMinor: number; creditMode: UpgradeQuote['creditMode'] } {
    const policy = this.catalogue.getCatalogue().upgradeCredit;
    const snap = ent.snapshot;
    const paidMinor =
      snap.source === 'purchase' || snap.source === 'complimentary'
        ? snap.priceMinor || fromListMinor
        : snap.source === 'grandfather'
          ? 0
          : 0;

    if (paidMinor <= 0 || snap.source === 'free_signup') {
      return { creditMinor: 0, creditMode: 'none' };
    }

    const activated = new Date(
      ent.hostingActivatedAt ?? snap.grantedAt,
    ).getTime();
    const ageMs = Date.now() - activated;
    const fullWindowMs = policy.fullCreditWithinDays * 24 * 60 * 60 * 1000;

    if (ageMs <= fullWindowMs) {
      // Credit prior package list toward new list; amount due = max(0, target - from)
      return {
        creditMinor: Math.min(fromListMinor, targetListMinor),
        creditMode: 'full_within_policy',
      };
    }

    const expires = ent.hostingExpiresAt
      ? new Date(ent.hostingExpiresAt).getTime()
      : NaN;
    if (!Number.isFinite(expires) || expires <= Date.now()) {
      return { creditMinor: 0, creditMode: 'none' };
    }
    const totalMs = expires - activated;
    const remainingMs = expires - Date.now();
    if (totalMs <= 0) {
      return { creditMinor: 0, creditMode: 'none' };
    }
    const creditMinor = Math.max(
      0,
      Math.round(fromListMinor * (remainingMs / totalMs)),
    );
    return { creditMinor, creditMode: 'proportional_remaining' };
  }

  calculateUpgradeQuote(
    ent: EffectiveEntitlements,
    toPlan: PlanId,
    billingInterval: BillingInterval = 'one_time',
  ): Omit<UpgradeQuote, 'quoteId' | 'expiresAt' | 'createdAt'> {
    const catalogue = this.catalogue.getCatalogue();
    const target = this.catalogue.getPackage(toPlan);
    if (!target || !target.active) {
      throw new BadRequestException(`Plan not available: ${toPlan}`);
    }
    if (toPlan === 'legacy' && !catalogue.featureFlags.legacyPlanEnabled) {
      throw new BadRequestException('Legacy plan is not available yet');
    }

    const fromPlan = ent.planId;
    if (fromPlan === toPlan) {
      throw new BadRequestException('Already on this plan');
    }
    const upgrades = this.entitlements.getAvailableUpgrades(ent);
    if (!upgrades.includes(toPlan)) {
      throw new BadRequestException(
        `Cannot upgrade from ${fromPlan} to ${toPlan}`,
      );
    }

    const targetPrice = packagePrice(target, billingInterval);
    if (!targetPrice) {
      throw new BadRequestException(
        `No ${billingInterval} price for ${toPlan}`,
      );
    }

    const fromProduct = this.catalogue.getPackage(fromPlan);
    const fromPrice = fromProduct
      ? packagePrice(fromProduct, billingInterval)
      : undefined;
    const fromListMinor = fromPrice?.priceMinor ?? 0;
    const listPriceMinor = targetPrice.priceMinor;

    const { creditMinor, creditMode } = this.computeCredit(
      ent,
      listPriceMinor,
      fromListMinor,
    );

    // Amount = target list − credit (never negative). Table deltas are not hardcoded.
    const amountMinor = Math.max(0, listPriceMinor - creditMinor);

    const activated = ent.hostingActivatedAt ?? ent.snapshot.grantedAt;
    const hostingYears = targetPrice.hostingYears ?? 1;
    const fromNewDuration = addYearsIso(activated, hostingYears);
    const existing = ent.hostingExpiresAt ?? fromNewDuration;
    const policy = catalogue.upgradeCredit;
    let hostingExpiresAtProposed = fromNewDuration;
    if (policy.neverShortenHostingWithoutConsent) {
      hostingExpiresAtProposed =
        new Date(existing) > new Date(fromNewDuration)
          ? existing
          : fromNewDuration;
    }

    return {
      memorialId: ent.memorialId,
      fromPlan,
      toPlan,
      billingInterval,
      currency: 'USD',
      listPriceMinor,
      creditMinor,
      amountMinor,
      creditMode,
      hostingExpiresAtProposed,
      catalogueVersion: catalogue.version,
    };
  }

  async createUpgradeQuote(
    memorialId: string,
    toPlan: PlanId,
    billingInterval: BillingInterval = 'one_time',
  ): Promise<UpgradeQuote> {
    const ent =
      await this.entitlements.getEffectiveEntitlementsById(memorialId);
    const base = this.calculateUpgradeQuote(ent, toPlan, billingInterval);
    const now = isoNow();
    const quoteId = newId();
    const expiresAt = new Date(Date.now() + UPGRADE_QUOTE_TTL_MS).toISOString();
    const quote: UpgradeQuote = {
      ...base,
      quoteId,
      expiresAt,
      createdAt: now,
    };

    try {
      await this.db.put(this.billingTable(), {
        ...quote,
        memorialId,
        sk: `QUOTE#${quoteId}`,
        type: 'upgrade_quote',
        status: 'open',
      });
    } catch {
      // Table may not exist yet — quote still returned for UI.
    }

    return quote;
  }

  async listUpgradeQuotes(
    memorialId: string,
    billingInterval: BillingInterval = 'one_time',
  ) {
    const ent =
      await this.entitlements.getEffectiveEntitlementsById(memorialId);
    const available = this.entitlements.getAvailableUpgrades(ent);
    return available.map((toPlan) => ({
      ...this.calculateUpgradeQuote(ent, toPlan, billingInterval),
      toPlan,
    }));
  }

  async getQuote(memorialId: string, quoteId: string): Promise<UpgradeQuote> {
    try {
      const item = await this.db.get<
        {
          type?: string;
        } & UpgradeQuote
      >(this.billingTable(), {
        memorialId,
        sk: `QUOTE#${quoteId}`,
      });
      if (item?.quoteId) return item;
    } catch {
      /* missing table */
    }
    throw new NotFoundException('Quote not found');
  }
}
