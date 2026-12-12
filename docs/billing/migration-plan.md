# Existing Memorial Migration (Revised)

## Goals

- No loss of URLs, content, bookConfig (preserve merge behaviour), privacy, admins, events, RSVP, attendance, death notices, media.
- **No automatic downgrade**; no immediate payment demand.
- Idempotent; dry-run; report; rollback strategy; audit.

## Approach

1. **Assess** each memorial: features used (gallery count, AV, bookConfig richness, events/QR, admin count, tree size, storage estimate).
2. **Assign grandfather** entitlement covering observed premium usage (catalogueVersion=`grandfather-v1`), status=`ACTIVE`, billingModel=`COMPLIMENTARY` or dedicated `GRANDFATHER`.
3. Optionally map to nearest package **for display** without stripping features above that package until family chooses a paid path.
4. Write `KalvettuBilling` purchase rows; leave profile plan field as cache.
5. Dry-run produces CSV/JSON report; no writes.
6. Re-run safe (skip if grandfather purchase already exists for memorial).

## Rollback

- Soft-disable grandfather purchases (`status=ROLLED_BACK`).
- Composer falls back to Free + any paid rows.
- Keep audit of migration batch id.

## Provisional AUD grandfather

If provisional AUD Build 1 grandfather already ran in an environment:

- Re-assess under revised Free base (gallery=0, AV paid).
- Migrate snapshot → multi-purchase composer rows without reducing access.
- Document mapping AUD plan ids → USD catalogue ids for reporting only.

## Acceptance

- Sample memorials retain AV/gallery/book after migration.
- bookConfig merge still works.
- Public pages unchanged for visitors.
