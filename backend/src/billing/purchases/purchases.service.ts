import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../../dynamodb/dynamodb.service';
import type {
  ActivePurchase,
} from '../entitlements/compose-entitlements';
import type {
  BillingModel,
  FeatureKey,
  PlanId,
  PlanLimits,
} from '../catalogue/product-catalogue.v2';

type BillingRow = {
  memorialId: string;
  sk: string;
  type?: string;
  purchaseId?: string;
  grantId?: string;
  productId?: string;
  kind?: 'package' | 'standalone';
  packageId?: PlanId;
  billingModel?: BillingModel;
  catalogueVersion?: string;
  features?: FeatureKey[];
  limits?: PlanLimits;
  limitDelta?: Partial<PlanLimits>;
  status?: string;
  activatedAt?: string;
  expiresAt?: string | null;
  source?: ActivePurchase['source'];
  eventId?: string;
  priceMinor?: number;
  reason?: string;
  planId?: PlanId;
};

@Injectable()
export class PurchasesService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
  ) {}

  private billingTable() {
    return this.config.get<string>('dynamodb.billing') ?? 'KalvettuBilling';
  }

  /**
   * List entitlement-bearing rows for a memorial (best-effort if table missing).
   */
  async listActivePurchases(memorialId: string): Promise<ActivePurchase[]> {
    let rows: BillingRow[] = [];
    try {
      rows = await this.db.query<BillingRow>(this.billingTable(), {
        KeyConditionExpression: 'memorialId = :m',
        ExpressionAttributeValues: { ':m': memorialId },
      });
    } catch {
      return [];
    }

    const purchases: ActivePurchase[] = [];
    for (const row of rows) {
      const mapped = this.mapRow(row);
      if (mapped) purchases.push(mapped);
    }
    return purchases;
  }

  private mapRow(row: BillingRow): ActivePurchase | null {
    const type = row.type ?? '';
    const isEntitlement =
      type === 'purchase' ||
      type === 'complimentary_grant' ||
      type === 'grandfather' ||
      type === 'standalone' ||
      row.sk?.startsWith('PURCHASE#') ||
      row.sk?.startsWith('GRANT#');
    if (!isEntitlement) return null;
    if (!row.productId && !row.packageId && !row.planId) return null;

    const packageId = row.packageId ?? row.planId;
    const kind: 'package' | 'standalone' =
      row.kind ??
      (type === 'standalone' ||
      (row.productId?.startsWith('standalone_') ?? false) ||
      (row.productId?.startsWith('assisted_') ?? false)
        ? 'standalone'
        : 'package');

    const source: ActivePurchase['source'] =
      row.source ??
      (type === 'complimentary_grant'
        ? 'complimentary'
        : type === 'grandfather'
          ? 'grandfather'
          : 'purchase');

    return {
      purchaseId: row.purchaseId ?? row.grantId ?? row.sk,
      productId:
        row.productId ??
        (packageId ? `pkg_${packageId}` : 'unknown'),
      kind,
      packageId,
      billingModel:
        row.billingModel ??
        (packageId === 'free' ? 'FREE_FOREVER' : 'ONE_TIME_FIXED_TERM'),
      catalogueVersion: row.catalogueVersion ?? 'v2',
      features: row.features ?? [],
      limits: row.limits,
      limitDelta: row.limitDelta,
      status: row.status ?? 'active',
      activatedAt: row.activatedAt ?? new Date(0).toISOString(),
      expiresAt: row.expiresAt,
      source,
      eventId: row.eventId,
      priceMinor: row.priceMinor,
      reason: row.reason,
    };
  }

  async putPurchase(item: Record<string, unknown>): Promise<void> {
    try {
      await this.db.put(this.billingTable(), item);
    } catch {
      // Table may not exist in every env — profile cache still updated by caller.
    }
  }
}
