# Kalvettu — Pricing & Feature Matrix

> **Superseded for implementation:** see **[`docs/billing/`](./billing/README.md)**  
> (revised **USD** annual + one-time packages, standalones, entitlement composer, Stripe plan, migration).  
> This file remains as earlier discussion only — do not use for prices or Free-tier limits.

**Purpose:** Decide which features belong on which pricing tier.  
**Status:** Draft for product discussion (prices are placeholders).  
**Product:** Kalvettu memorial + digital கல்வெட்டு book (`kalvettu.tamilmarabu.com`)

Use this doc to:

1. Lock tier names and what each family pays for  
2. Mark **Included / Limit / Add-on / Not in tier**  
3. Note **Built today** vs **Needs gating** (code work to enforce)

---

## Suggested tiers (starting point)

| Tier | Who it’s for | Suggested price (TBD) | Memorials | Positioning |
|------|----------------|------------------------|-----------|--------------|
| **Free** | Trying the product, simple remembrance page | $0 | 1 | Public page + basic tributes |
| **Family** | One family managing an active memorial | $X / memorial / year | 1 | Events, media, care, multi-admin |
| **Kalvettu** | Full digital + printable book | $Y / memorial / year | 1 | Book designer, death notice, live stream |
| **Legacy** | Extended family / community organisers | $Z / year | Up to N | Multiple memorials, higher limits, priority support |

**Billing unit recommendation:** charge **per memorial** (not per admin login). Admins are invited under a memorial.

**Optional add-ons** (any paid tier): print pack (PDF/print assist), extra storage, extra admins, custom domain/subdomain branding.

---

## Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Included |
| 🔢 | Included with a numeric limit |
| ➕ | Paid add-on |
| — | Not available on this tier |
| 🟡 | Built in product today — **needs entitlement gating** before sell |
| 🟢 | Built and already naturally scoped (or easy to gate) |
| ⚪ | Spec / not built yet |

---

## 1. Memorial page (public)

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Public memorial page (slug URL) | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Privacy levels (public / family / private) | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Profile photo + biography | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Portrait frame (circle / oval / square / rectangle) | ✅ basic | ✅ | ✅ full controls | ✅ | 🟡 |
| Garland, lamps, bottom flowers, size fine-tune | — | ✅ | ✅ | ✅ | 🟡 |
| Section order + expand/collapse defaults | — | ✅ | ✅ | ✅ | 🟡 |
| Funeral live stream & recorded videos section | — | — | ✅ | ✅ | 🟡 |
| Death Notice page (multi-language headings, images, PDF) | — | — | ✅ | ✅ | 🟡 |
| “Other Kalvettu pages” strip + public directory | ✅ view | ✅ view | ✅ + configure | ✅ + configure | 🟡 |
| Tamil Marabu rituals content links | ✅ | ✅ | ✅ | ✅ | 🟢 |

---

## 2. Tributes & care

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Public “Share your memory” form | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Admin approve / reject tributes | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Tribute images (up to 3 per tribute) | 🔢 1 | 🔢 3 | 🔢 3 | 🔢 3 | 🟡 |
| Tribute image resize in editor | — | ✅ | ✅ | ✅ | 🟡 |
| Voice / video tribute attachments | — | ✅ | ✅ | ✅ | 🟢 |
| Care gestures (flowers, lamp, etc.) + review | ✅ view | ✅ | ✅ | ✅ | 🟢 |
| Family invite links for contributors | — | ✅ | ✅ | ✅ | 🟢 |

---

## 3. Media gallery

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Photo gallery on memorial | 🔢 20 | 🔢 200 | 🔢 500 | 🔢 2000+ | 🟡 |
| Admin batch upload | 🔢 5 at a time | 🔢 20 | 🔢 20 | 🔢 20 | 🟡 |
| Videos & voice in Media | — | ✅ | ✅ | ✅ | 🟢 |
| Lightbox full-view photos | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Storage quota (S3) | 🔢 500 MB | 🔢 5 GB | 🔢 15 GB | 🔢 50 GB+ | ⚪ |

---

## 4. Family tree

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Family tree view (public + admin) | 🔢 limited people | ✅ | ✅ | ✅ | 🟢 |
| Add partner / siblings / children | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Birth order + **multiple children at once** | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Nested children / partner siblings / hover kids | — | ✅ | ✅ | ✅ | 🟢 |
| Family tree in Kalvettu book / print | — | — | ✅ | ✅ | 🟢 |

---

## 5. Events & RSVP

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Create events (final rites, memorial days) | — | ✅ | ✅ | ✅ | 🟢 |
| Public RSVP pages | — | ✅ | ✅ | ✅ | 🟢 |
| WhatsApp invite text | — | ✅ | ✅ | ✅ | 🟢 |
| Attach event photos to WhatsApp share | — | ✅ | ✅ | ✅ | 🟢 |
| Venue-only QR sign-in (GPS geofence) | — | ➕ or ✅ | ✅ | ✅ | 🟡 |
| Venue sign-in CSV export | — | ✅ | ✅ | ✅ | 🟢 |
| Auto email reminders (day-7 / day-1) | — | ✅ | ✅ | ✅ | 🟢 |

---

## 6. Kalvettu book (Print Kalvettu)

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Online Book View (`?view=book`) | 🔢 cover + bio only | 🔢 limited chapters | ✅ full | ✅ full | 🟡 |
| Print / Save as PDF | — | — | ✅ | ✅ | 🟢 |
| Front & back cover designer | — | — | ✅ | ✅ | 🟢 |
| Page background colour / image | — | — | ✅ | ✅ | 🟢 |
| Samarpanam, Thothiram hymns, deity images | — | — | ✅ | ✅ | 🟢 |
| Inline images in hymn/section text (e.g. singer photo) | — | — | ✅ | ✅ | 🟢 |
| Inner cover portrait + திதி வெண்பா | — | — | ✅ | ✅ | 🟢 |
| Select/order tributes & photos for the book | — | — | ✅ | ✅ | 🟢 |
| Custom A5 pages / freeform canvas | — | — | ✅ | ✅ | 🟢 |
| நன்றி நவிலல் / ஊர்ச்சிறப்பு / முடிவுரை | — | — | ✅ | ✅ | 🟢 |
| Hide Kalvettu assets from public Media gallery | — | — | ✅ | ✅ | 🟢 |

---

## 7. Admin & collaboration

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Owner account | ✅ 1 | ✅ 1 | ✅ 1 | ✅ 1 | 🟢 |
| Invited memorial admins | — | 🔢 3 | 🔢 10 | 🔢 25+ | 🟡 |
| Permission grants (edit / family / tributes / media) | — | ✅ | ✅ | ✅ | 🟢 |
| Dashboard memorial card quick links | ✅ | ✅ | ✅ | ✅ | 🟢 |
| Change history / audit log | — | ✅ | ✅ | ✅ | 🟢 |
| Multiple memorials under one owner | — | — | 🔢 1–2 | ✅ N | 🟡 |

---

## 8. Branding & support (mostly future)

| Feature | Free | Family | Kalvettu | Legacy | Built |
|---------|------|--------|----------|--------|-------|
| Tamil Marabu / Kalvettu branding | ✅ | ✅ | ✅ | Optional remove | ⚪ |
| Custom subdomain (`family.tamilmarabu.com`) | — | — | ➕ | ✅ | ⚪ |
| Priority email / WhatsApp support | — | — | ✅ | ✅ | ⚪ |
| Assisted book layout / print coordination | — | — | ➕ | ✅ | ⚪ |

---

## Recommended packaging (decision summary)

### Free — “Remembrance page”
Keep people in the funnel: one public page, biography, basic portrait, tributes (text + 1 image), light family tree, care gestures. **No** events, **no** full book designer, **no** death notice / live stream.

### Family — “Active memorial”
Everything Free plus: events + RSVP + WhatsApp, richer media, care review, multi-admin, full portrait décor, section expand defaults. Venue QR can be included or sold as add-on.

### Kalvettu — “Digital கல்வெட்டு”
Everything Family plus: full book designer, print/PDF, death notice, funeral videos, page backgrounds, hymn inline images, tribute selection for the book. **This is the flagship paid tier.**

### Legacy — “Family office / community”
Everything Kalvettu plus: multiple memorials, higher storage/admins, optional branding/support packages.

---

## Implementation notes (before selling)

1. **Entitlements** — store `plan` (or `features[]`) on the memorial/profile; check in dashboard UI and API for gated actions (book save, venue sign-in, media count, admin invites).  
2. **Soft limits first** — show upgrade prompts in UI before hard API blocks.  
3. **Don’t gate viewing** of content already published if a plan lapses (grace period); gate **new edits / uploads**.  
4. **bookConfig merge** — already fixed so Edit Memorial and Print Kalvettu don’t wipe each other; keep that when adding plan fields.  
5. **Storage metering** — not built; start with media **count** limits, then S3 size later.

---

## Open decisions (fill in)

| Question | Decision |
|----------|----------|
| Currency & region (AUD / LKR / USD)? | |
| Annual vs one-time memorial fee? | |
| Free forever or Free trial (e.g. 30 days Family)? | |
| Venue QR: Family included or add-on? | |
| What happens after unpaid renewal? | |
| Print book physical fulfilment: in-house vs partner? | |
| Legacy max memorials / storage numbers? | |

---

## Change log

| Date | Note |
|------|------|
| 2026-12-12 | Initial draft from current Kalvettu feature set |
