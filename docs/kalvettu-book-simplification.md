# Kalvettu book subsystem simplification

Assessment only. No application code was changed. Phase 1 waits for approval.

## Goal

Replace the freeform A5 page designer with a template-based Book Manager. Keep memorial content editable. Publish a static page set. Read that set in a flipbook.

Reference: [araviram.com/arunachalam-ponnambalam](https://araviram.com/arunachalam-ponnambalam) uses a FlipHTML5 viewer over finished pages. Kalvettu should keep Tamil Marabu branding and the existing Next.js, NestJS, DynamoDB, S3, Vercel, and App Runner stack.

## Current architecture

The public book is generated on every visit from live memorial data plus `bookConfig`. There is no published page store.

| Layer | Current behaviour |
|-------|-------------------|
| Edit | `/dashboard/memorials/:id/print` is a 1,977-line Kalvettu designer. `?edit=` opens one page. |
| Store | Designer output lives on `KalvettuProfiles.bookConfig` and related book fields. |
| Read | `/memorial/:slug?view=book` builds React A5 leaves in the browser, measures overflow, and turns one HTML leaf at a time. |
| Print | Browser `window.print()` with A5 CSS. Word export is a separate `.docx` builder. |
| Media | Existing presign/confirm upload to S3. Book images use `media:<id>` or `/kalvettu/...`. |

## Assessment

### 1. Editor components, services, and routes

- Route: `frontend/src/app/dashboard/memorials/[id]/print/page.tsx`
- Designer UI: `frontend/src/components/kalvettu-designer/*`, `KalvettuCoverDesigner.tsx`, `KalvettuSectionDesigner.tsx`, `KalvettuProfileTemplate.tsx`
- Save/upload: `useKalvettuSave.ts`, `useKalvettuUploads.ts`
- Config helpers: `frontend/src/lib/kalvettu-book-config.ts`
- Public host: `MemorialPublicView.tsx` with `?view=book` and `?print=1`
- Hymn pool is used by the designer; keep it as a content source, not as a page canvas.

### 2. Database schema

Book state is on the memorial profile in `KalvettuProfiles`:

- `bookSectionOrder`, `bookPhotoMode`, `bookSelectedPhotoIds`
- `bookTributeMode`, `bookTributeIds`
- `bookCoverMode`, `bookCoverMediaId`, `bookCoverBottomMediaId`
- `bookSamarpanam`, `bookPanchapuranam`, `bookSivapuranam`, `bookMudivurai`, `bookNanriNavilal`
- `bookConfig`: covers, hymns, section styles, custom pages, chapter order, page background/frame, tribute leaf styles, plus Edit Memorial keys (`sectionExpanded`, `deathNotice`, `funeralVideos`, portrait flags)

There is no book table and no published-page record. `KalvettuMedia` stores uploaded images.

### 3. PDF generation

There is no server PDF library. Print uses `useBookPrint.ts`, `book-print.ts`, and `@media print` A5 rules. QR print also calls `window.print()`. `docs/samples/sample-kalvettu-book.pdf` is a sample file, not a generator.

### 4. Image processing

No Sharp, canvas rasteriser, or thumbnail pipeline. The browser displays original S3 images. Designer assets are ordinary media uploads tagged with the `[kalvettu-book]` caption prefix.

### 5. Flipbook components

`BookMemorial.tsx` is a single-leaf reader: previous/next, keyboard arrows, page-turn sound, zoom, read-aloud, and print options. `buildBookPages.tsx` creates the leaf list. CSS turns the HTML leaf; it does not flip pre-rendered page images.

### 6. Upload infrastructure

Reuse `frontend/src/lib/upload-media.ts` and the Nest media presign/confirm routes. Private galleries still use `GET /profiles/:id/media/public/book` so published book images remain visible. Keep `s3:` keys in stored HTML and resolve signed URLs on read.

### 7. Template management

Templates today are code defaults, not managed records:

- Built-in parchment and deity files under `frontend/public/kalvettu/`
- Hymn defaults in `kalvettu-hymn-defaults.ts`
- Profile page template in `KalvettuProfileTemplate.tsx`
- Cover and section canvas builders in `kalvettu-book-config.ts`

Admins can override parchment, deity, fonts, and canvas elements per memorial. There is no template catalogue UI.

### 8. Auth, authorization, and entitlements

- Designer writes need memorial admin permission and `kalvettuBook`.
- Print and QR need `bookPrint` and `bookQr`.
- Free and Family keep `bookPreviewBasic`.
- Edit Memorial may save only `sectionExpanded`, `deathNotice`, `funeralVideos`, and portrait flags without the designer.
- `assertMemorialUpdateFeatures` already blocks designer `bookConfig` keys without `kalvettuBook`.

### 9. Duplicate rendering

The same leaf is drawn in more than one place:

- Online book: `buildBookPages.tsx`
- Designer preview: cover canvas, section designer, biography/tribute/kavasam leaf previews
- Print: a second React tree of the same pages
- Word export: `kalvettu-docx-export.ts` rebuilds chapter content again

Biography, tribute, and kavasam pagination each measure text in the browser so the designer and the book stay aligned.

### 10. Dependencies that could later be removed

Frontend runtime dependencies are Next, React, DOMPurify, and `docx`. `docx` is used only for book Word export. No PDF or image-processing package is installed. After the canvas designer is retired, the large cover/section canvas editors and browser pagination measurers can go. Do not add FlipHTML5 or another hosted flipbook SDK unless a later phase proves the in-app reader cannot match the reference.

### 11. Existing books that need migration

The live table currently has two memorials:

| Memorial | Saved book state | Migration need |
|----------|------------------|----------------|
| `kandappar-thangavadivel` | Full designer config: covers, seven hymns, section styles, two custom pages, chapter order, tribute styles. Current section styles use combination/guided layouts, not freeform canvas elements. | Must keep reading this `bookConfig` until a published page set exists. |
| `vadivambikai-manoharan` | Only Edit Memorial keys: death notice, funeral videos, portrait flags, section expand defaults. | Can use default templates with no designer migration. |

Until publish exists, `?view=book` must keep rendering the current live book.

### 12. Lines of code

Book subsystem count: **15,678 lines across 42 files**.

Largest files:

- Designer page: 1,977
- `kalvettu-book-config.ts`: 1,675
- `KalvettuCoverDesigner.tsx`: 1,657
- `buildBookPages.tsx`: 1,206
- `kalvettu-docx-export.ts`: 1,104
- `KalvettuSectionDesigner.tsx`: 1,045
- `BookMemorial.tsx`: 823

Shared entitlement checks in `feature-access.ts` are extra and stay.

## Target architecture

1. **Book Manager** edits content and template choices: include/hide chapters, order, hymn text, biography, tribute selection, photos, covers, acknowledgements.
2. **Templates** fill A5 pages from memorial data. No freeform canvas.
3. **Publish** writes a static page set: ordered page images or HTML snapshots plus a manifest in S3, with the manifest key on the memorial.
4. **Flipbook** reads only the published manifest. Page turn, zoom, and mobile controls stay in Tamil Marabu chrome.
5. **Live memorial pages** stay dynamic. Classic view, biography, tributes, and gallery do not become static.

## Implementation plan

Do not start Phase 1 until this plan is approved.

### Phase 1 — Book Manager

- Add a template Book Manager on the existing print route, gated by `kalvettuBook`.
- Reuse memorial biography, tributes, family, photos, hymns, and covers.
- Keep saving compatible `bookConfig` keys so the current reader still works.
- Leave canvas editing in place but unused by the new manager.

### Phase 2 — Static publish

- Render the template book to a published page list.
- Store page assets in S3 and a small manifest on the memorial.
- Keep the current live renderer as fallback when no manifest exists.

### Phase 3 — Flipbook reader

- Point `?view=book` at the published pages when a manifest exists.
- Keep page-turn, keyboard, mobile stacked controls, and full-width pages.
- Keep print/PDF and book QR on the published set for `bookPrint` / `bookQr`.

### Phase 4 — Retire the canvas designer

- Migrate `kandappar-thangavadivel` by publishing from its saved content.
- Remove unused canvas editors, duplicate preview renderers, and browser reflow code.
- Update `docs/kalvettu-steering-spec.md` to the template/publish/flipbook behaviour.

## Compatibility rules

- Do not drop `bookConfig` until every designed memorial has a published book or a confirmed fallback.
- Keep `s3:` storage, MIME inference, and signed URL escaping.
- Keep package gates: Family and Free may preview; only Kalvettu designs, prints, and shares the book QR.
- Do not change memorial plan data as part of this work.

## Out of scope for Phase 1

- Application code changes
- New hosting, FlipHTML5 account, or PDF microservice
- Physical print fulfilment
- Unrelated dashboard or billing work
