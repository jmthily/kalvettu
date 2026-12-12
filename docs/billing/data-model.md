# Billing Data Model (Revised)

Follow existing DynamoDB single-table / typed-SK conventions. Prefer **one** `KalvettuBilling` table (or extend memorial table with careful SK prefixes) — **not** one table per entity.

## Suggested physical table: `KalvettuBilling`

| PK | SK | Entity |
|----|----|--------|
| `BILLING#{billingAccountId}` | `ACCOUNT` | BillingAccount |
| `BILLING#{billingAccountId}` | `SLOT#{memorialId}` | Legacy memorial slot |
| `MEM#{memorialId}` | `ENTITLEMENT#{purchaseId}` | MemorialEntitlement / Purchase |
| `MEM#{memorialId}` | `STORAGE` | MediaUsage rollup |
| `MEM#{memorialId}` | `RESERVE#{uploadId}` | UsageReservation |
| `EVT#{eventId}` | `ENTITLEMENT#{purchaseId}` | EventEntitlement |
| `USER#{sub}` | `BILLING_LINK` | User → billing account |
| `CATALOGUE` | `PLAN#{planId}#v{n}` | ProductPlan version |
| `QUOTE#{quoteId}` | `META` | UpgradeQuote |
| `TXN#{paymentRef}` | `META` | PaymentTransaction |
| `WH#{eventId}` | `META` | WebhookEvent (idempotency) |
| `GRANT#{grantId}` | `META` | ComplimentaryGrant |
| `PRINT#{orderId}` | `META` | PrintOrder (Build 7) |
| `AUDIT#{yyyy-mm}` | `{ts}#{id}` | BillingAuditLog |

GSIs (as needed): `GSI1` by `stripeCustomerId`, `GSI2` by `expiresAt` for lifecycle jobs, `GSI3` by `ownerSub`.

## Logical fields (Purchase / Entitlement)

- productId, catalogueVersion, billingModel  
- memorialId / eventId / billingAccountId  
- customerSub, paymentRef, stripe ids  
- activatedAt, expiresAt, status  
- features[], limits{}, storageBytes  
- supersededBy (upgrades)

## Memorial profile

Keep `plan` / `entitlementSnapshot` as **cache only**; source of truth = purchase rows (+ Free base).  
Migration may temporarily write grandfather snapshot until purchases exist.

## Conditional writes

- Webhook: put `WH#{eventId}` if not exists.  
- Activate purchase once per `paymentRef`+`productId`.  
- Storage reservation: increment if `used + reserved + request ≤ allowance`.

## Transactions

Prefer TransactWrite for: webhook dedupe + purchase create + entitlement activate + audit.
