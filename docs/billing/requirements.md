# Billing Requirements (Revised)

Supersedes AUD one-time-only requirements. Prices/limits are **configurable drafts**.

## Functional

1. Free forever basic memorial while platform operates.
2. Versioned product catalogue (packages + standalones) with EN/TA names, USD minor units, billing models, limits, Stripe IDs, Coming Soon, display order.
3. Memorial may hold **multiple concurrent** active purchases; independent expiry.
4. Packages: Free, Family, Kalvettu, Legacy (Legacy behind flag).
5. Annual subscription and one-time fixed-term for paid packages.
6. Standalone catalogue; skip charge if package already includes feature.
7. Entitlement engine authoritative on backend; frontend gating UX only.
8. Charge memorial packages, not admin seats; multi-memorial per user with different packages.
9. Legacy: ≤5 memorials, 10 GB **shared** storage.
10. Stripe Checkout + verified webhooks; idempotent activation.
11. Upgrades with backend quotes and configurable credit; preserve data; never silently shorten hosting.
12. Expiry: notices → grace → Free + keep standalones → 12mo recovery read-only premium media → no silent TTL delete.
13. S3 metering: customer-visible quota vs infrastructure cost; reservations; WebP optimisation (no generative face AI).
14. Public pricing page (Annual/One-time, USD, EN/TA); memorial billing dashboard; no ads on public memorial pages.
15. Complimentary grants with audit; no hardcoded privilege emails.
16. Grandfather existing memorials; idempotent migration with dry-run.
17. Platform admin billing dashboard (Build 6).
18. Physical print orders (Build 7) disabled until partners ready.

## Non-functional

- Secrets not in repo; test/prod Stripe split.
- Audit all entitlement mutations.
- Rate-limit checkout endpoints.
- No regressions to memorial/book/tribute behaviour.
- Production payments and automatic permanent media deletion require explicit approval.
