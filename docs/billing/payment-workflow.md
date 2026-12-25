# Payment Workflow (Revised — Stripe)

**Status:** Stripe Checkout is the payment path. Bank transfer / PayID / manual card are not used.

## Principles

- Checkout sessions created **only** on backend.
- Never trust frontend amounts.
- Entitlements activate only after **verified** Stripe webhooks (+ amount/currency/reference checks).
- Idempotent processing; dedupe webhook event ids.
- Separate Stripe test vs production configs; secrets in existing AWS secrets manager.

## Checkout (packages & standalones)

```
Client → POST /billing/memorials/:id/checkout
  Auth: memorial owner
  Body: kind (package|standalone|upgrade), planId?, billingInterval?, productIds?, quoteId?
Backend:
  validate product active + entitlement not already included
  compute upgrade quote if upgrading
  create Stripe Checkout Session with server prices
  return session URL
Client → Stripe hosted Checkout
Stripe → POST /billing/webhook → Kalvettu

Production webhook URL: `https://4fpkpswfrk.ap-southeast-2.awsapprunner.com/api/billing/webhook`
If the custom API domain is attached later: `https://api.tamilmarabu.com/api/billing/webhook`
Local Stripe CLI: `stripe listen --forward-to localhost:3021/api/billing/webhook`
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
