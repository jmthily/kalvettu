# Operational Cost Model (Draft)

Track infrastructure cost separately from customer-facing quota pricing.

## Cost drivers

| Driver | Notes |
|--------|-------|
| S3 storage | Originals + WebP/thumbs + backups (infra) |
| S3 egress | Public memorial media, signed URLs |
| DynamoDB | Memorial + billing + webhook idempotency |
| App Runner | Nest API; webhook volume |
| Vercel | Frontend; pricing/billing pages |
| SES | Expiry/renewal/billing emails |
| Stripe fees | % + fixed per successful charge |
| Print partners | Pass-through (Build 7); not in digital package |

## Pricing vs cost (review before launch)

- Free forever memorials: portrait + text + gestures — low media cost; monitor abuse.
- Family 1 GB / Kalvettu 3 GB / Legacy 10 GB shared — validate against average AV upload sizes.
- Standalone 500 MB packs — margin after Stripe + S3.
- Annual vs one-time 10y — model cash flow and long-term hosting liability.

## Controls

- Quota + reservation before upload.
- Abandoned multipart cleanup.
- Periodic reconciliation reports for finance.
- Feature flag Legacy until shared storage accounting proven.

Update this document with measured averages before enabling production payments.
