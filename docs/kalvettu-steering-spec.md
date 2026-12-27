# Kalvettu — Steering Specification

Steering document for product behaviour, technical constraints, and agent guidance.
Use this when implementing or reviewing memorial, tribute, media, book-view, and deploy work.

**Stack:** Next.js 15 (`frontend/`) → NestJS API (`backend/`) → DynamoDB + S3 + SES  
**Hosts:** Vercel (frontend) · AWS App Runner (API) · custom domains under tamilmarabu.com  
`https://tamilmarabu.com` is the Tamil Marabu hub, including `/rituals`. `https://kalvettu.tamilmarabu.com` is the Kalvettu product. There is no `/tamilmarabu` page.

---

## 1. Product identity

Kalvettu is a **digital memory book** for Tamil heritage memorials:

- Public memorial pages (classic + book views)
- Family tree, tributes/memories, care gestures, events/RSVP, media gallery
- Admin dashboard for owners and granted admins
- No account required for public tribute contribution (family approval before publish)

Brand / UX rules for new UI:

- Prefer existing cream / maroon / gold design language already in the app
- Do not invent a separate purple/AI-default theme
- Mobile-first: phone must be usable for memorial nav, contribute, book view, and recording

---

## 2. Deploy rules (critical)

| Change location | Redeploy |
|-----------------|----------|
| `frontend/**` only | **Vercel** |
| `backend/**` (API, S3 validation, tribute upload, signed URLs) | **App Runner** |
| Both | Both |

Voice/video **attach will fail** on production if App Runner is stale (classic error: `File type audio/webm not allowed for photo`).

Local ports (dev): frontend `:3020`, API `:3021`.

---

## 3. Memorial public experience

### 3.1 Views

- **Classic:** long-scroll sections with anchors (`#family`, `#media`, `#events`, `#tributes`, `#care`). Biography lives on its own page (`/memorial/:slug/biography`); the classic home keeps a short preview plus a link.
- **Biography page:** full biography. Linked from the memorial home hero, the classic Biography section, and the memorial top menu on every public memorial page. Admin add/edit lives on `/dashboard/memorials/:id/biography`.
- Signed-in admins with memorial permission add/edit biography with shared rich-text tools for font, size, colour, images, and Tamil typing. The same editor tools apply to tributes and other rich-text memorial edits. Store HTML with `s3:` image keys; resolve signed URLs on read and HTML-escape `&` in those attributes. Older `lifeHistory` text is shown as part of biography and is cleared into `biography` on the next save.
- **Book:** paginated “book” experience (`?view=book`) with:
  - Read aloud (speechSynthesis + play embedded audio/video in order). Stop reading cancels the current speech and does not continue to the next line.
  - Turning a book page plays a short paper page-turn sound. The first and last leaves stay silent when there is no page to turn.
  - If automatic biography, tribute, or kavasam pagination changes the page count, the book stays on the leaf the reader is viewing. After 4.6 சகலகலாவல்லி மாலை the next leaves continue through 4.7 ஸ்கந்த சஷ்டி கவசம். After Biography, Turn page opens the first page of the first tribute. Kavasam leaves are measured from the kavasam leaf box, so turning from Biography onto a tribute does not add hymn pages or skip that first tribute leaf.
  - Print / Save as PDF (`window.print` + print CSS)
  - Book − / % / + changes the online leaf size. 100% is the former 150% reading size, fitted to the current screen so phone, tablet, and desktop show the whole leaf. Tribute type scales with that leaf so the A5 layout stays readable. Print stays one A5 leaf per page. Enlarging or shrinking the book, including on a phone, keeps the leaf the reader is viewing.
  - Biography flows onto following A5 leaves (`bio`, `bio-p2`, …) instead of scrolling inside one page. The life story can be edited on the Biography page or on each automatic leaf in the Kalvettu designer. Font size and X/Y from that canvas apply to every biography leaf. Each leaf is filled from the measured page box, so a smaller or larger font reflows the biography across pages. The designer lists every automatic biography leaf so each page can be opened and edited, and Preview can turn through every biography book page.
  - Memories & Tributes paginate onto A5 leaves, including continuation pages and shared pages. Each tribute starts on its own leaf unless a shared page still fits. After Biography, the next leaf is the first page of the first tribute. If a tribute overflows, the extra text continues onto the next leaf instead of shrinking onto one page. Shared tributes that overflow move to one tribute per page. Type fills each A5 leaf automatically: a short tribute grows to fill the page, and leftover text continues onto the next leaf. A tribute with a photo and a voice recording shows both on the book leaf. A tribute that is only photos fills each A5 leaf with one photo; a second photo continues onto the next leaf. Online book leaves scale that type with the leaf width so BOOK 100% and 150% stay readable. Pasted inline font sizes follow the leaf body size. The designer lists every automatic tribute leaf with the same text, images, and recordings as the book. There are no column or manual type controls. The “Tribute from” heading is bold. Click a leaf to change that tribute’s displayed name and background.
  - Hymn, memorial profile, and other designed leaves keep their words inside the A5 frame, above the page number. If canvas or parchment text would overlap the next block or spill past the frame, the book shrinks that text to fit.
  - ஸ்கந்த சஷ்டி கவசம் is stored as one hymn. The book fills each A5 parchment leaf and continues leftover verses onto the next leaf automatically, including for a new memorial that chooses this hymn. Designer Preview uses those same leaves. Each kavasam leaf shows `tamilmarabu.preserve@gmail.com` at the bottom, above the page number. Selected words or lines can be bold, italic, a different size, or left, centre, or right aligned, so a heading can be centred without changing the verses. Page font size and the text-box X, Y, width, and height reflow the automatic leaves.

### 3.2 Navigation

- Desktop: header links for memorial sections. Biography goes to `/memorial/:slug/biography`; other sections stay on the classic page anchors.
- Mobile: hamburger menu must expose the same links (Biography, Family, Media, Events, Tributes, Care, Book view, Share / Voice memory)
- Public memorial pages with a top menu (classic, book, biography, death notice, contribute) must show the same memorial links, including Biography.
- Dashboard memorial card links: View page, Edit, **Biography**, Family, Events, Tributes, Care, **Media**, **View media**, History
- Admin memorial tabs include **Biography** after Edit on every dashboard memorial page.

### 3.3 Media section

Public **Media** section shows approved gallery items:

- Photos
- Videos
- Voice recordings (admin gallery audio)

Tribute-attached voice/video live **inside the tribute message**, not only in the Media gallery.

Gallery visibility is `mediaVisibility` on the memorial (`private` default; `public` optional):

- Private: classic and book Media sections show **Request permission**. Visitors enter email. Family members can be matched/linked later; friends must choose the family-tree person they are linked to.
- Private gallery lock applies to the Media gallery only. Images already placed on published Kalvettu covers, designed pages, page backgrounds, and the death notice stay visible so the saved book still renders. `GET /profiles/:id/media/public/book` returns only those published book/death-notice items.
- Admin confirms the request and links it in the family tree on the Media dashboard. Granted and declined requests are listed separately. History records who granted or declined each request.
- Signed-in memorial admins with media permission can preview the private gallery on the public memorial. Other visitors still use **Request permission**.
- After approval, each later visit still requires **Request permission**. If that email is already approved, access is granted immediately and `viewCount` is incremented. After a pending request, the same form offers **Check again and view photos**.
- Granted viewers can look at media; the gallery blocks download controls, context-menu save, and drag. Signed URLs use `Content-Disposition: inline`.
- Public people lists must not expose family emails.

### 3.4 Book settings (admin-controlled; stored on memorial profile)

Fields on memorial / profile (when present):

| Field | Meaning |
|-------|---------|
| `bookSectionOrder` | Ordered list of section keys for book pages (e.g. `bio`, `family`, `media`, `events`, `tributes`, `care`, `share`) |
| `bookPhotoMode` | `all` \| `selected` |
| `bookSelectedPhotoIds` | Media IDs used when mode is `selected` |
| `bookTributeMode` | `all` \| `selected` — which tributes appear in the online / print Kalvettu |
| `bookTributeIds` | Ordered tribute IDs when mode is `selected` (default: one tribute per leaf; `tributesBook.sharedPages` can stack 2+) |
| `bookConfig.chapterOrder` | Order of movable Kalvettu chapters (Print admin ↑↓); front/back covers stay fixed |

Cover page always comes first. Empty sections are skipped.

**Admin Print tab** (`/dashboard/memorials/:id/print`): design tribute inclusion/order, save to the memorial, then open book view (`?view=book`) or print options (`?view=book&print=1`). Online book page-turn should match the printable leaf layout. Every book leaf, including சமர்ப்பணம் and other full-page canvas pages, shows a page number by default in online view and print. Each page or section can place that number at the bottom (default) or the top, and can hide the number when it covers the words. Biography continuation leaves follow the Biography page-number setting. Tribute leaves follow the Memories & Tributes setting.

Kalvettu generator page editing uses the freeform A5 canvas, except the memorial profile page (Page 3), which can use a portrait template or the existing saved configuration. The profile template chooses a memorial photo, square or rectangle frame, tall or short lamps, incense, flowers, flower garland, and மண்ணில் / விண்ணில் labels with dates. Switching modes keeps the other configuration until save. Under the canvas, each page can choose a parchment and a deity: built-in frames/art, or any existing uploaded image, plus an upload for new parchment and deity images. The deity sits on the parchment. Each section keeps its own parchment and deity choice. Saved guided, parchment, and leftover canvas pages still render in the online book until that page is saved from the canvas. Image refs stay `media:<mediaId>` or static `/kalvettu/...` paths. When a page has one large image, including a parchment with heading or verse on it, the designer and book fit that image to the A5 leaf so the design has no empty margin and edge art stays visible. The memorial profile page keeps the portrait proportions so the photo is not stretched. Each page editor has a Preview button that shows the same A5 leaf as the online book, including the page frame and page number when that page keeps the number visible. A long biography continues onto the next book pages automatically; the Biography designer lists every automatic leaf so each page can be opened and edited, Preview can turn through those same leaves, and extra designed pages still follow after the automatic continuation pages. Font size and X/Y set on the Biography canvas apply to every biography leaf. Canvas text can select a line or words and apply bold, italic, or a font. Memories & Tributes lists every automatic tribute leaf, including images, continuation pages, and shared pages, so each leaf can be opened to change the displayed name and background. Type fills the A5 leaf automatically.

Edit Memorial saves profile fields and the public-page section order / expand-collapse defaults. Biography is added or edited on the dashboard Biography section or on each automatic Biography leaf in the Kalvettu designer. Plan and payment are managed on Billing. Edit Memorial must send only the `bookConfig` keys that form owns (`sectionExpanded`, `deathNotice`, `funeralVideos`, portrait flags) and must not overwrite biography. Edit Memorial does not include biography. Saving those keys does not require the Kalvettu designer. Basic death notice is included on every package; premium notice fields need `deathNotice`. The API JSON body limit is 2 MB because a full Kalvettu `bookConfig` can exceed Express's default 100 KB.

### 3.5 Billing

- Public packages: Remembrance free, Family USD 49 / 10 years, Kalvettu USD 99 / 10 years.
- Public `/pricing` and memorial Billing show the same package cards: bilingual names, taglines, one-time prices, hosting notes, and the first four highlights with checkmarks. Kalvettu is Recommended. Only one package is selected at a time; the saved package keeps a Current badge. Plan choice and Stripe Checkout live on Billing. Edit Memorial does not include Plan & billing.
- Public pricing is grouped as Memorial packages (from free / USD 49 / USD 99), Standalone services (from USD 4.99), and Personalised assistance (from USD 29.99). Assistance stays coming soon until staffed.
- Public `/pricing` shows Memorial packages first, then What each package includes and the category table, then Standalone services, then Personalised assistance. Coverage includes basic death notice (included on every package), premium death notice, venue QR, event RSVP, photo gallery, audio/video tributes, book designer, print-ready PDF, memorial book QR, extra storage, and assisted services. Kalvettu book designer is a one-time USD 49.99 add-on.
- Remembrance includes a basic death notice. Premium death notice (newspaper name, photos, PDF) is USD 9.99 on Remembrance and included on Family and Kalvettu. Edit Memorial may save `bookSectionOrder` and Edit Memorial `bookConfig` keys without the Kalvettu designer. Designer `bookConfig` keys still need `kalvettuBook`.
- Community standalone services include 31st-day and annual remembrance invitations at USD 4.99. Unbuilt extras and physical print/plaque stay coming soon; physical Kalvettu book printing is quotation-only until partners are live. Print-ready PDF and Memorial book QR stay coming soon for purchase; Kalvettu includes both.
- Owners add Family from **Billing**. Paid packages and add-ons are paid only with Stripe Checkout. Bank transfer, PayID, BSB, account numbers, and manual card payment are not shown. Features unlock after the Stripe webhook confirms payment.
- Standalone services on Billing show whether the package currently chosen on Billing includes each add-on (included, not included, or already purchased). Checkout must skip any service already included in the saved memorial package or already purchased. Extra storage add-ons remain payable.
- When selected standalones cost the same or more than a covering package, recommend that package. Family includes the premium death notice, so a USD 49.95 basket of death notice + venue QR + RSVP + gallery + AV tributes recommends Family at USD 49.

---

## 4. Tributes & memories

### 4.1 Lifecycle

1. Public or admin creates tribute (HTML message ± images ± audio/video)
2. Public submissions start **pending** (`approved: false`)
3. Admin **Approves** → appears on public wall / book tributes page
4. Admin can **Edit**, **Reorder** published tributes, **Delete tribute**, or **Delete recording** (individual AV clip)

Admin-created tributes publish immediately.

### 4.2 Content model

- Message is HTML (rich text)
- Images: max **3** per tribute (`MAX_TRIBUTE_IMAGES`)
- Voice/video clips: max **2** per tribute (`MAX_TRIBUTE_AV`)
- Storage of media `src` must use durable keys: `src="s3:profiles/{memorialId}/tribute-uploads/{id}.{ext}"`
- On read (list/get), resolve `s3:` → fresh signed URLs (HTML-escape `&` as `&amp;` in attributes)

### 4.3 Critical implementation rule — never put AV in contentEditable

Browsers strip `<audio>` / `<video>` from contentEditable. Therefore:

- Keep written HTML in the rich-text editor
- Keep recordings in a separate **attachments** list
- Merge on save: `mergeTributeHtml(textHtml, avStorageHtml[])`
- On load: `splitTributeAv(message)` to separate text vs clips

### 4.4 Record / attach flow (must work)

1. Open recorder (Voice or Video)
2. Start → Stop → preview player
3. **Attach to tribute** (upload via presign PUT + confirm)
4. UI must show player under **Attached voice / video**
5. Contributor/admin clicks **Submit** / **Save changes (including voice/video)**

If Attach fails with `not allowed for photo`, backend is classifying MIME incorrectly — fix/redeploy API.

### 4.5 Upload typing rules (backend)

Tribute upload DTO must accept `mediaType: photo | video | audio`.

Always classify from MIME when possible:

- `audio/*` → audio
- `video/*` → video
- `image/*` → photo

Allowed examples:

- audio: `audio/webm`, `audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/mp4`
- video: `video/webm`, `video/mp4`, `video/quicktime`, `video/ogg`

Strip codec params before validate (`audio/webm;codecs=opus` → `audio/webm`).

Public memorials: anyone may upload tribute media.  
Non-public memorials: logged-in admin may upload (OptionalAuth + admin role).

### 4.6 Delete rules

| Actor | When | What |
|-------|------|------|
| Contributor | Before Submit | **Delete recording** on attached preview |
| Admin | After save | **Delete recording** on each clip in Review Tributes |
| Admin | Anytime | **Delete tribute** (whole post) |
| Public visitor | After submit | **Cannot** delete |

### 4.7 Display (Review Tributes + public wall)

Use `TributeContent`:

- Render text HTML sanitized (DOMPurify; allow `audio`, `video`, `source`, `controls`)
- Extract AV with **regex** (not DOMParser alone) so signed URLs with `&` are not mangled
- Show labelled players: “Voice message” / “Video message”
- Each tribute on the classic wall and Review Tributes has its own **Text − / % / +** size control. Book view keeps the toolbar control, stored per tribute leaf.

Kalvettu designer Memories & Tributes lists every included tribute leaf, with tribute images shown on the A5 preview. Each preview fits the leaf the same way as book view, including shared pages. If a tribute overflows, the extra text continues onto the next leaf, and a shared page that overflows becomes one tribute per page. Type fills each A5 leaf automatically. A tribute with a photo and a voice recording shows both. A tribute that is only photos fills each A5 leaf with one photo, and a second photo continues onto the next leaf. Pasted inline font sizes follow the leaf body size. There are no column or manual type controls. The “Tribute from” heading is bold. A tribute can still keep its own displayed name and background picture. Click a leaf to change that name and background.

If Review Tributes shows no player:

- Recording may never have been stored (attach failed or save skipped)
- Or App Runner not redeployed / message has no `<audio>`/`<video>`
- Or signed URL resolution failed (message still has unusable `s3:` or expired non-normalized URLs)

---

## 5. Admin Media gallery

Dashboard tab **Media** (`/dashboard/memorials/[id]/photos`):

- Upload photo / video / audio
- Approve / unapprove / delete
- Dedupe photos by content hash when available
- Approved items appear on public Media section
- Set gallery private/public, review email permission requests, link each requester to a family-tree person, grant or decline, and see view counts

This is separate from tribute-embedded recordings.

---

## 6. Family, events, care (related)

- **Family tree:** editable by admins / scoped family editors; export/import supported in product
- **Events & RSVP:** create events, RSVP pages, WhatsApp share, event photos. Public memorial page hides Events for now (`SHOW_EVENTS_ON_PUBLIC_MEMORIAL = false`); invitees use direct RSVP links only.
- **Care:** candle / flowers / prayer / incense gestures; animate onto portrait; admin approve/delete

Do not break these when changing tribute/media/book code.

---

## 7. Auth & permissions

Memorial page grants (per admin, per memorial): e.g. `memorial`, `family`, `tributes`, `media`.

- Owner has full access
- Invited admins honour grants
- Public tribute create does not require login
- Admin tribute update/approve/reject/reorder requires auth + tributes permission

---

## 8. API surface (tributes / media highlights)

### Tributes (memorial-scoped)

- `GET /memorials/:id/tributes/public` — approved only, S3-resolved
- `GET /memorials/:id/tributes` — admin list, S3-resolved
- `POST /memorials/:id/tributes` — public create (normalize HTML for storage)
- `POST /memorials/:id/tributes/admin` — admin create (auto-approved)
- `POST /memorials/:id/tributes/upload/presign` — photo/video/audio
- `POST /memorials/:id/tributes/upload/confirm`
- `PUT /memorials/:id/tributes/reorder`
- `PATCH /tributes/:tributeId` — update
- `POST /tributes/:tributeId/approve`
- `POST /tributes/:tributeId/reject` — deletes

### Gallery media

- Under `/profiles/:id/media/...` (list public/admin, presign, confirm, approve, delete, dedupe)

### Memorial book settings (when implemented/persisted)

- Via memorial `PATCH` fields: `bookSectionOrder`, `bookPhotoMode`, `bookSelectedPhotoIds`

---

## 9. Frontend key files

| Area | Files |
|------|--------|
| Public memorial / book | `frontend/src/components/MemorialPublicView.tsx` |
| Tribute HTML utils | `frontend/src/lib/tribute-html.ts` |
| Tribute display | `frontend/src/components/TributeContent.tsx` |
| Admin tribute form | `frontend/src/components/TributeEditForm.tsx` |
| Recorder | `frontend/src/components/TributeMediaRecorder.tsx` |
| Public contribute | `frontend/src/app/memorial/[slug]/contribute/page.tsx` |
| Admin review | `frontend/src/app/dashboard/memorials/[id]/tributes/page.tsx` |
| Gallery admin | `frontend/src/app/dashboard/memorials/[id]/photos/page.tsx` |
| Site nav (mobile menu) | `frontend/src/components/home/HomeChrome.tsx`, `AuthNav.tsx` |
| API client | `frontend/src/lib/api.ts` |

Backend:

| Area | Files |
|------|--------|
| Tributes | `backend/src/tributes/tributes.controller.ts`, `dto/tribute-image.dto.ts` |
| S3 | `backend/src/s3/s3.service.ts` (`resolveMediaType`, `validateUpload`) |
| HTML S3 helpers | `backend/src/common/content-media.util.ts` |
| Memorial mapping | `backend/src/common/memorial-mapper.ts`, `memorials/*` |

---

## 10. Mobile responsiveness requirements

Must work on small iPhone screens:

- Memorial hamburger nav with all section links
- Contribute / record / attach buttons full-width where needed
- Book view: Previous/Next stack vertically on mobile (`flex-col` → `sm:flex-row`)
- Book view: at 100% the A5 leaf fits the phone, tablet, and desktop screen, so the page can be read without horizontal scrolling. Zoom above 100% may scroll if the enlarged leaf is wider than the screen.
- Audio/video players `w-full`
- Avoid horizontal overflow; use wrap / stack for toolbars

---

## 11. Planned / requested (not all necessarily shipped)

- **Transcription:** optional speech-to-text when tribute has voice/video but little/no written text, so content can be “read” digitally / aloud
- Admin UI to reorder **classic** sections as well as book
- Book photo picker UI: all vs selected gallery photos (fields exist in model/book renderer path — ensure admin edit UI + App Runner persist)

---

## 12. Agent / contributor checklist

When changing tributes or media:

1. Never rely on contentEditable to retain audio/video
2. Store `s3:` keys; resolve on read; escape `&` in HTML attributes
3. Infer media type from MIME; do not default AV to photo
4. Redeploy **App Runner** for backend MIME/upload/resolve changes
5. Redeploy **Vercel** for UI/player/nav changes
6. Verify on **Review Tributes**: Attach → Save → reload → player visible
7. Verify public page after approve
8. Keep mobile usable

---

## 13. Acceptance tests (manual)

### Voice tribute (admin)

1. Tributes → Add voice on a tribute  
2. Record short clip → Attach (see player)  
3. Save changes  
4. Leave edit mode — player still visible  
5. Approve if pending — public tribute wall shows player  

### Video tribute

Same as voice; MIME `video/webm` or `video/mp4` must attach without photo error.

### Delete

1. Before submit: Delete recording removes preview  
2. After save (admin): Delete recording removes clip only  
3. Delete tribute removes entire entry  

### Book view (phone)

1. Open memorial → Book view  
2. Nav / Previous / Next usable without horizontal cut-off  
3. Read aloud / Print controls wrap  

### Deploy sanity

1. After backend change, App Runner health OK  
2. Attach no longer returns `not allowed for photo` for webm audio/video  

---

## 12. Billing & entitlements

**Source of truth:** [`docs/billing/README.md`](./billing/README.md) (public offer: Free, Family USD 49 / 10 years, Kalvettu USD 99 / 10 years, plus add-ons).  
Prior AUD one-time catalogue/UI in the repo is **provisional scaffolding** — rewrite only after the billing plan is approved.

Hard rules:

- Principle: basic remembrance free forever; premium services optional
- Stripe confirms payment; Kalvettu entitlement **composer** grants features (multi-purchase; not a single plan field alone)
- Backend asserts are authoritative; frontend gates are UX only
- Do **not** enable automatic permanent media deletion without explicit approval
- Catalogue **v2** public packages are Free, Family USD 49 / 10 years, and Kalvettu USD 99 / 10 years, plus standalones
- Stripe Checkout is the only payment path. Production webhook URL: `https://4fpkpswfrk.ap-southeast-2.awsapprunner.com/api/billing/webhook`. If `api.tamilmarabu.com` is attached later, use `https://api.tamilmarabu.com/api/billing/webhook`. Local Stripe CLI forwards to `http://localhost:3021/api/billing/webhook`.
- Preserve `bookConfig` merge when updating billing fields on profiles
- Legacy is not a public package
- No payment prompts on public memorial / tribute / condolence pages

---

*Last updated from Kalvettu memorial / tribute / media / book / billing workstreams. Prefer this file over ad-hoc chat memory when continuing product work.*
