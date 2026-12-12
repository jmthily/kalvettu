# Phased Implementation Plan (Revised) — Awaiting Approval

**Do not start Build 1 rework until this plan is approved.**  
Provisional AUD catalogue/entitlement/UI remains in repo as transitional; treat as tech debt.

---

## Build 1 — Catalogue & entitlement foundation

**Status:** Landed (2026-12-12) — awaiting env table create / smoke on App Runner.

**Work**
- Rewrite versioned USD catalogue (packages annual+one-time, standalones, billing models).
- Entitlement **composer** (Free base ∪ purchases ∪ grants ∪ grandfather).
- `hasFeature` / `assertFeatureAccess` / storage & limit helpers.
- Complimentary grants + audit; grandfather migration dry-run path.
- Document DynamoDB keys; create `KalvettuBilling` (or approved equivalent) when ready.
- Legacy behind feature flag.
- Align Free snapshot: no gallery, no AV, no book designer, no events/QR.

**Acceptance**
- [x] Catalogue prices/limits loaded from catalogue v2 (not scattered hardcoded USD).
- [x] Memorial with gallery standalone + book standalone: both features true; gallery expiry leaves book (unit tests).
- [x] Free memorial: written tributes OK; gallery/AV/book features absent (unit tests).
- [x] Complimentary grant activates same features as paid package (unit + grants service).
- [x] Grandfather dry-run report; mirror snapshot / no silent downgrade.
- [ ] Existing memorial/book/tribute flows — smoke after deploy (manual).

---

## Build 2 — Pricing & billing UI

**Work**
- Public `/pricing`: Annual | One-time, USD, EN/TA, Free→Legacy, standalones, retention summary; Kalvettu flagship highlight.
- Memorial billing dashboard: package, model, entitlements, dates, renewal, storage, counts, add-ons, upgrades, history placeholders.
- Admin-only upgrade prompts; **no** payment UI on public memorial pages.
- Standalone product picker for implemented services only.

**Acceptance**
- [ ] Pricing matches catalogue version; toggle annual/one-time.
- [ ] Dashboard shows multi-entitlement state.
- [ ] Locked feature in admin shows upgrade path; public pages clean.
- [ ] Responsive desktop/tablet/mobile; cream/maroon/gold branding.

---

## Build 3 — Stripe

**Work**
- Test Stripe config + secrets.
- Backend Checkout (subscription + payment modes).
- Verified webhooks; idempotent activation; amount/currency checks.
- Payment history + receipts; reconciliation hooks.
- No activate-on-success-URL.

**Acceptance**
- [ ] Unauthorised checkout rejected.
- [ ] Duplicate webhook does not double-grant.
- [ ] Bad signature / wrong amount rejected.
- [ ] Annual cancel retains access to period end.
- [ ] One-time does not auto-renew.
- [ ] **Prod payments off** until explicit approval.

---

## Build 4 — Storage & usage enforcement

**Work**
- Customer-visible S3 metering + reservations.
- Enforce gallery / tribute photo / tree / admin / memorial-slot limits.
- Legacy shared pool accounting (flagged).

**Acceptance**
- [ ] Over-quota upload blocked; concurrent reservation safe.
- [ ] Derivatives not double-counted in customer quota.
- [ ] Legacy shared sum across memorials correct when flag on.

---

## Build 5 — Lifecycle

**Work**
- Renewal, cancel, upgrades + credit quotes, storage add-ons, hosting extensions.
- Expiry emails; grace; recovery read-only; data export.
- Auto permanent delete **disabled**.

**Acceptance**
- [ ] Grace keeps premium; post-grace Free + active standalones.
- [ ] Recovery allows renew + export; basics never removed.
- [ ] Upgrade never shortens hosting without consent.
- [ ] No DynamoDB TTL content wipe.

---

## Build 6 — Platform admin & launch readiness

**Work**
- Platform billing dashboard; catalogue admin; promos; revenue/failures/refunds views; audit.
- Migration validation; security test pass; ops cost review.

**Acceptance**
- [ ] Manual grant requires reason + actor audit.
- [ ] Catalogue change does not mutate existing purchase catalogueVersion.
- [ ] Launch checklist signed (payments still gated).

---

## Build 7 — Physical print

**Work**
- Partner config, quotes, order workflow, shipping/tracking, payment.
**Acceptance**
- [ ] Disabled in prod until partners approved.
- [ ] Digital package price excludes print/shipping.

---

## Cross-cutting each build

- Unit + integration tests per [test-plan.md](./test-plan.md).  
- Update steering when behaviour ships.  
- No regressions to bookConfig merge / tribute media rules.
