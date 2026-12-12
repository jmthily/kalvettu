# Storage Accounting & Retention (Revised Draft)

## Dual metering

| Meter | Includes | Charged to customer? |
|-------|----------|----------------------|
| Customer-visible quota | Original uploads (photos, AV, tribute attachments, user page assets, death notice assets, event photos, customer PDFs) | Yes |
| Infrastructure | Thumbnails, optimised WebP, system backups | No (ops cost) |

Do **not** double-charge for derivatives of the same upload.

## Enforcement (Build 4)

- Pre-upload reservation by declared size + MIME.  
- Validate actual size after S3 complete.  
- Concurrent upload protection via reservation rows.  
- Failed / abandoned multipart cleanup.  
- Periodic S3 ↔ DynamoDB reconciliation.  
- Legacy: sum usage across memorials in billing account ≤ shared pool + add-ons.

## Image pipeline

Reuse existing optimisation; prefer high-quality lightweight WebP.  
**Never** use generative AI to alter a deceased person’s face.

## Retention (draft — not auto-delete)

| Content | Policy |
|---------|--------|
| Free forever basics | Retain while platform operates |
| Premium content after package expiry | Read-only through grace + 12-month recovery |
| After recovery | **No automatic permanent deletion** until formal business approval |
| DynamoDB TTL | **Must not** silently delete memorial content |

Refunds/disputes: audit only; content remains unless separate legal process.

## Export (Build 5)

Authorised download: photographs, AV, family tree, written tributes, previously generated documents where available.
