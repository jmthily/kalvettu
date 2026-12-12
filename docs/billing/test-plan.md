# Billing Test Plan (Revised)

Cover unit, integration, and e2e as builds land. Keep memorial/book/tribute regression suites green throughout.

## Catalogue & entitlements (Build 1)

- Free memorial create → Free base only.
- Multi independent entitlements; one expiry leaves others.
- Complimentary grant = paid package features.
- Grandfather dry-run + apply idempotent.
- assertFeatureAccess denies Free gallery/AV/book.
- Existing bookConfig merge unchanged.

## UI (Build 2)

- Pricing Annual/One-time; EN/TA smoke.
- Billing dashboard multi-purchase display.
- No payment chrome on public memorial pages.
- Upgrade prompt only in admin contexts.

## Stripe (Build 3)

- Annual + one-time + standalone checkout happy path (test mode).
- Failed payment; cancelled checkout.
- Subscription renew / cancel-at-period-end.
- Duplicate webhook; invalid signature; delayed delivery; wrong amount.
- Unauthorised checkout.
- Refund/dispute audit without content delete.

## Storage & limits (Build 4)

- Quota enforcement; concurrent uploads; Legacy shared pool.
- Gallery / tree / admin / memorial-slot limits.

## Lifecycle (Build 5)

- Upgrade credit quote; hosting not shortened without consent.
- Grace; recovery read-only; add-on expiry; data export.
- Notifications scheduled (can assert job payload in unit tests).

## Admin / migration / i18n (Build 6+)

- Platform grant audit; promo codes; migration report.
- Tamil/English strings for pricing and billing.

## Explicit non-goals until approved

- Production Stripe live charges.
- Automatic permanent media deletion.
