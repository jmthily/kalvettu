# Subscription & Hosting Lifecycle (Revised)

## Annual subscription

1. Checkout (Stripe Checkout, mode=`subscription`, annual price).
2. Webhook `checkout.session.completed` / `invoice.paid` → activate/renew entitlement for paid period.
3. Auto-renew until customer cancels future renewals.
4. Cancel: retain access until period end; set `cancelAtPeriodEnd`.
5. Failed payment: Stripe retry → notify → mark past_due; do not silently delete content.
6. Reactivation: customer can resume before or after grace per policy.

## One-time fixed-term package

1. Checkout mode=`payment`.
2. Activate hosting from activation date + catalogue duration (e.g. 10 years).
3. No auto-renew.
4. Reminders before hosting expiry (30d / 7d / day-of).

## Standalone / per-event / storage

Independent purchase rows with own `expiresAt`.  
Expiry does not affect unrelated rows.

## Unpaid renewal / premium expiry

Configurable defaults (draft until approved):

| Phase | Duration | Behaviour |
|-------|----------|-----------|
| Pre-expiry notices | 30d, 7d, day-of | Email authorised billing contacts |
| Grace | 30 days | Premium features still available |
| Post-grace | — | Revert package features to Free; keep active standalones |
| Recovery (read-only premium content) | 12 months | Renew/reactivate; export photos/AV/tree/tributes/docs |
| After recovery | Policy TBD | **No DynamoDB TTL silent delete**; permanent auto-delete **disabled** until business approval |

**Always keep** while platform operates: name, dates, basic portrait, biography, written tributes, basic family tree, gestures, memorial URL.

## Upgrade path

Backend quote: new product − configurable credit for remaining value of current commitments.  
Checkout with quote id. On webhook success: activate new commitment; retire superseded package row without shortening agreed hosting unless customer opted in.

## Complimentary

Same entitlement rows with `billingModel=COMPLIMENTARY`; audit grantor, reason, expiry.
