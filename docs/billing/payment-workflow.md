# Payment Workflow (Revised — Stripe)

**Status:** Design only until Build 3. No production payments without explicit approval.

## Principles

- Checkout sessions created **only** on backend.
- Never trust frontend amounts.
- Entitlements activate only after **verified** Stripe webhooks (+ amount/currency/reference checks).
- Idempotent processing; dedupe webhook event ids.
- Separate Stripe test vs production configs; secrets in existing AWS secrets manager.

## Checkout (packages & standalones)

```
Client → POST /billing/checkout
  Auth: memorial owner or billing-authorised admin
  Body: productId, memorialId?, eventId?, billingInterval? (annual|one_time), quantity?
Backend:
  validate product active + entitlement not already included
  compute upgrade quote if upgrading
  create Stripe Checkout Session (server price IDs)
  return session URL
Client → Stripe hosted Checkout
Stripe → webhook → Kalvettu
```

## Webhooks to handle

| Event | Action |
|-------|--------|
| `checkout.session.completed` | One-time: create Purchase + activate entitlements |
| `invoice.paid` | Subscription create/renew |
| `customer.subscription.updated` | Cancel-at-period-end, status |
| `customer.subscription.deleted` | End access at period boundary |
| `invoice.payment_failed` | Mark past_due; notify |
| `charge.refunded` / disputes | Audit; **do not auto-delete** memorial content |

## Verification

1. Signature on **raw** body.
2. Match payment amount, currency, metadata `purchaseRef` / `quoteId`.
3. Conditional DynamoDB write on `eventId` (WebhookEvent SK).
4. Transactional entitlement activation where possible.

## Success URL

Show “processing / pending confirmation” until entitlements refresh from API — **not** activate on redirect.

## Payment methods

Enable eligible Stripe methods: cards, Apple Pay, Google Pay (region-dependent). No raw card storage.
