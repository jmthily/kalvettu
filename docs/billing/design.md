# Billing Design (Revised)

## Layers

1. **Catalogue** — versioned `ProductPlan` / prices / features / limits (code seed → later DynamoDB admin).
2. **Purchases** — rows in billing store: package, standalone, storage, complimentary, grandfather.
3. **Composer** — `getEffectiveEntitlements` unions Free base + active purchases.
4. **Enforcement** — Nest guards/services on upload, gallery, AV, book, events, QR, admin invite, tree size.
5. **Payments** — Stripe Checkout + webhooks (Build 3).
6. **UI** — `/pricing`, memorial Billing tab, upgrade prompts in admin only.

## Free base features (always)

Memorial profile, dates, portrait, bio, written tributes + moderation, basic family tree (limit), care gestures, privacy, permanent URL, basic frame, authorised export (when built).

## Provisional vs target

| Area | Provisional (repo today) | Target |
|------|--------------------------|--------|
| Currency / prices | AUD one-time | USD annual + one-time + standalones |
| Entitlement | Single snapshot | Multi-purchase composer |
| Free gallery | 50 photos | 0 gallery |
| Free AV | Allowed in snapshot | Paid / standalone |
| Venue QR | Add-on only | Included Family+; standalone for Free |
| Stripe | Not wired | Build 3 |
| KalvettuBilling table | Documented optional | Required for multi-purchase + webhooks |

## Frontend

- `plans.ts` from catalogue API or shared constants matching catalogue version.
- Pricing: Annual | One-time toggle; highlight Kalvettu; standalone section; retention summary.
- Billing dashboard: package, model, entitlements, expiry, renewal, storage, counts, add-ons, history, cancel/renew/export.
- Gate copy when admin hits locked feature; never on public tribute/condolence surfaces.

## Backend modules (target)

```
billing/
  catalogue/
  entitlements/   # composer + assert*
  purchases/
  quotes/
  checkout/       # Build 3
  webhooks/       # Build 3
  storage/        # Build 4
  lifecycle/      # Build 5 notifications/grace
  admin/          # Build 6
  print/          # Build 7
```

## Reuse

Existing memorial CRUD, bookConfig merge, media upload pipelines, events/RSVP/QR, tribute AV, PlanPicker/upgrade banner patterns, History/audit patterns, AWS secrets pattern.
