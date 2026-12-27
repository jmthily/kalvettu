# Kalvettu Billing — Revised Assessment & Spec Index

**Status:** Draft for approval — **do not treat as live commercial policy**  
**Supersedes:** Prior AUD / one-time-only billing briefs and `docs/billing` drafts through 2026-12-12  
**Date:** 2026-12-12 (revised)  
**Principle:** *Remembering loved ones is free. Additional services for preserving and sharing memories are optional paid features.*

| Gate | Rule |
|------|------|
| Production Stripe | Checkout + webhook; live keys stay in App Runner env |
| Automatic permanent media deletion | **Off** until retention policy approved |
| Code implementation of this revised model | **Build 1 in progress / landed** — USD catalogue v2 + entitlement composer |

## Document index

| Document | Purpose |
|----------|---------|
| [requirements.md](./requirements.md) | Functional & non-functional requirements |
| [design.md](./design.md) | Architecture overview |
| [billing-architecture.md](./billing-architecture.md) | Unified billing types & entitlement composition |
| [pricing-model.md](./pricing-model.md) | USD packages, annual/one-time, standalones |
| [feature-entitlement-matrix.md](./feature-entitlement-matrix.md) | Features × Free/Family/Kalvettu/Legacy × built status |
| [payment-workflow.md](./payment-workflow.md) | Checkout, subscriptions, webhooks |
| [subscription-lifecycle.md](./subscription-lifecycle.md) | Renewals, cancel, grace, recovery |
| [data-model.md](./data-model.md) | DynamoDB entities & access patterns |
| [migration-plan.md](./migration-plan.md) | Grandfathering existing memorials |
| [security-considerations.md](./security-considerations.md) | AuthZ, secrets, privacy |
| [storage-retention-policy.md](./storage-retention-policy.md) | Quota, grace, recovery, deletion draft |
| [operational-cost-model.md](./operational-cost-model.md) | Cost sketch (USD, draft) |
| [test-plan.md](./test-plan.md) | Test matrix by build |
| [printing-fulfilment.md](./printing-fulfilment.md) | Physical books (Build 7, disabled) |
| [tasks.md](./tasks.md) | Phased builds & acceptance criteria |

Related: [`../kalvettu-steering-spec.md`](../kalvettu-steering-spec.md) · [`../kalvettu-pricing-features.md`](../kalvettu-pricing-features.md) (historical)

---

## 1. Current feature & architecture assessment

| Layer | State |
|-------|--------|
| Frontend | Next.js 15 on Vercel — memorial page, book view, admin dashboard, Media, Events, Family, Tributes, Care |
| Backend | NestJS on App Runner — JWT admins, memorial permissions, S3 uploads, SES hooks |
| Data | DynamoDB (`KalvettuProfiles`, Media, People, Events, History, …) + S3 |
| Brand | Cream / maroon / gold — preserve |

**Product capabilities already built (high level):** public memorial, privacy, biography, portrait décor, written + voice/video tributes, care gestures, family tree, events/RSVP/WhatsApp/venue QR, media gallery, full Kalvettu book designer + print/PDF, death notice, funeral videos, multi-admin grants, audit history.

---

## 2. Existing billing functionality (as of this revision)

A **provisional** billing stack was started against the **previous AUD one-time** brief. It is **misaligned** with this revised model and must be treated as scaffolding to rewrite, not as the commercial source of truth.

| Component | Exists? | Alignment with revised model |
|-----------|---------|------------------------------|
| `backend/src/billing/` catalogue v1 | Yes | ❌ AUD; one-time only; Free hosting 1 year; Legacy 3 memorials / 25 yr |
| EntitlementsService (single snapshot) | Yes | ⚠️ Too narrow — needs **multi-purchase composition** |
| Complimentary grants + grandfather | Yes | ♻️ Reusable pattern; rewrite snapshots |
| Upgrade quotes | Yes | ⚠️ AUD deltas; rewrite for dual prices + catalogue versions |
| `/pricing` + billing dashboard tab | Yes | ⚠️ AUD / one-time UI; needs Annual↔One-time + standalones |
| Stripe Checkout / webhooks | Yes | Stripe-only payment path; webhook activates entitlements |
| Annual subscriptions | No | Required |
| Standalone product purchases | No | Required |
| Multi-entitlement composition | No | Required (Free + gallery + book + event…) |
| S3 storage metering | No | Build 4 |
| Grace / recovery lifecycle | No | Build 5 |
| Physical print orders | No | Build 7 (disabled) |

Memorial still has convenience fields: `plan`, `planStatus`, `paymentMethod`, `entitlementSnapshot`, `hosting*`. **Revised model must not rely on a single plan name alone.**

---

## 3. What can be reused

- Auth, ProfileOwnerGuard, memorial permission grants  
- Media MIME/S3/signed URLs + image optimisation (quota later)  
- Full Kalvettu book / death notice / events / venue QR **product code**  
- `bookConfig` opaque merge  
- History audit pattern  
- UI shells: PlanPicker, PlanUpgradeBanner, `/pricing`, billing tab (reshape, don’t scrap)  
- Provisional `KalvettuBilling` table shape (PK memorialId / SK typed items) — extend, don’t discard  

---

## 4. Features requiring entitlement gating (backend authoritative)

| Area | Free forever | Paid (package and/or standalone) |
|------|--------------|----------------------------------|
| Memorial profile, dates, bio, URL | ✅ | — |
| Profile / basic portrait | ✅ | Advanced décor paid |
| Written tributes + approve/reject | ✅ | Tribute **images** paid |
| Care gestures | ✅ | — |
| Basic family tree (≤10) | ✅ | Larger / nested paid |
| Data export (personal) | ✅ | — |
| Photo gallery | ❌ | Family+; standalone gallery coming soon |
| Audio / video tributes | ❌ | Family+; standalone AV storage coming soon |
| Events / RSVP / WhatsApp | ❌ | Family+; per-event standalone coming soon |
| Venue QR | ❌ | Included Family+; per-event standalone coming soon |
| Kalvettu book designer | ❌ | Kalvettu+; standalone book designer coming soon |
| Print-ready PDF / memorial book QR | ❌ | Included on Kalvettu; paid add-ons coming soon |
| Basic death notice | ✅ | Every package |
| Premium death notice | ❌ | Family+; standalone coming soon |
| Funeral livestream / videos | ❌ | Kalvettu+ |
| Multi-admin | ❌ | Family+ |
| Multiple memorials / shared storage | ❌ | Legacy (flagged) |

---

## 5. Not yet implemented (do not advertise as available)

- Stripe (test or live)  
- Annual subscription lifecycle UI  
- Standalone checkout  
- Storage metering & reservations  
- Legacy multi-memorial slots + shared 10 GB meter  
- Grace / recovery automation + SES reminder schedule  
- Platform billing admin console  
- Physical print partner checkout  
- Media reorder on memorial page (separate product ask)  
- Heritage archive / succession / custom branding  

---

## 6–9. Change surface (summary)

| Layer | Required changes |
|-------|------------------|
| **Frontend** | USD catalogue; Annual/One-time toggle; Free forever messaging; standalone shop; multi-entitlement billing dashboard; gate gallery/AV/book/events; remove AUD one-time assumptions |
| **Backend** | Product catalogue v2 (billing models); entitlement **composer**; purchases/subscriptions; Stripe session + webhooks; assertFeature/quota on write paths |
| **DynamoDB** | Extend `KalvettuBilling` (PURCHASE, SUB, ADDON, EVENT, WH, GRANT); optional `BillingAccount` for Legacy; usage counters |
| **AWS** | Stripe secrets on App Runner; webhook URL; SES templates; optional EventBridge/cron for renewals/expiry (Build 5) |

---

## 10. Stripe integration design (preview)

- **Checkout** `mode=payment` for one-time packages, standalones, extensions, future print deposits  
- **Checkout** `mode=subscription` for annual Family / Kalvettu / Legacy  
- Server-created sessions only; Price IDs from catalogue  
- Webhook signature on raw body; idempotent activation  
- Entitlement engine **independent** of Stripe — Stripe confirms money; Kalvettu grants features  
- Test vs live configs; production live mode gated  

---

## 11. Migration & rollback

See [migration-plan.md](./migration-plan.md).

- Existing memorials: **grandfather** premium-equivalent access (no forced pay, no content loss)  
- Dry-run → report → apply → audit  
- Rollback via feature flag / snapshot clear script  
- Preserve `bookConfig`  

---

## 12. Security & privacy

See [security-considerations.md](./security-considerations.md). Backend asserts; no public-page ads; privacy settings survive expiry; refunds don’t auto-delete content.

---

## 13. Operational cost assessment

See [operational-cost-model.md](./operational-cost-model.md). Free forever + long fixed terms + International USD require validation against S3/App Runner/Stripe fees before Legacy launch and before marketing 10-year commitments.

---

## 14. Risks & unresolved business decisions

| Item | Risk / open question |
|------|----------------------|
| Free forever + unlimited basic memorials | Platform cost; abuse (bots) — rate limits / fair-use? |
| Grandfather scope | Full Kalvettu forever vs time-boxed grandfather? **Needs approval** |
| Tribute images on Free | Spec: 0 photos/tribute — confirm existing Free tributes with images stay readable |
| Gallery already populated on Free memorials | Read-only vs force hide until purchase? Prefer **read published, block new uploads** |
| Annual ↔ one-time credit | Policy must be configurable; no hardcoded deltas |
| Venue QR standalone $9.99 vs included in Family | OK if assert “already included” skips charge |
| Personalised assistance | From USD 29.99 — ops fulfilment, enable only when staffed |
| Physical print | Partner contracts — Build 7 off |
| Currency | USD primary; future multi-currency via catalogue regions |
| Prior AUD provisional code | Must be rewritten — risk of shipping wrong prices if Vercel/App Runner deploy current UI |

---

## 15. Inconsistencies (repo ↔ prior brief ↔ this revision)

| Topic | Prior AUD brief / code | **This revision** |
|-------|------------------------|-------------------|
| Currency | AUD | **USD** |
| Free hosting | 1 year | **Forever while platform operates** |
| Free gallery | 20 photos / 100 MB | **0 gallery; basic portrait only** |
| Free tribute images | 1 | **0** |
| Free family tree | 20 | **10** |
| Family price | A$49 one-time / 10 yr | **USD 49 one-time / 10 yr** |
| Kalvettu price | A$99 / 15 yr | **USD 99 one-time / 10 yr** |
| Public packages | Free + Family + Kalvettu + Legacy | **Free, USD 49, USD 99. Standalones coming soon** |
| Billing models | One-time fixed only | **Annual + one-time + standalones + …** |
| Entitlements | Single plan snapshot | **Compose many active purchases** |
| Media gallery | Soft UI gate | **Paid; Free excluded** |
| Standalone services | Add-ons sketch | **First-class catalogue** |
| Expiry | READ_ONLY sketch | **30-day grace → Free + 12-mo recovery** |

---

## 16. Phased plan (for review — no code until approved)

| Build | Scope | Prod Stripe? |
|-------|--------|--------------|
| **1** | Catalogue v2 (USD, billing models, standalones), entitlement **composer**, grandfather, complimentary | No |
| **2** | Pricing UI Annual/One-time, standalone selection, multi-entitlement billing dashboard | No |
| **3** | Stripe test: subscriptions + one-time + webhooks + receipts | Test only |
| **4** | S3 metering, quotas, Legacy shared storage | No |
| **5** | Renewals, cancel, upgrades, add-ons, grace/recovery, export | No |
| **6** | Platform admin, promos, refunds, launch readiness | Optional |
| **7** | Physical print partners | Disabled until partners ready |

Acceptance criteria: [tasks.md](./tasks.md).

---

## 17. Recommendation before Build 1

1. **Approve** this revised docs set (prices remain draft/configurable).  
2. **Approve** grandfather policy (suggested: existing memorials keep current capabilities as grandfathered COMPOSITE entitlements; new Free memorials follow Free forever rules).  
3. Explicitly authorize **rewriting** provisional AUD catalogue/UI.  
4. Then commence **Build 1 only**.  

**Do not enable production payments or automatic permanent deletion without separate written approval.**
