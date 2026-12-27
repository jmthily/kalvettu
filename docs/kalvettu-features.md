# Kalvettu Features

Kalvettu is a digital memorial and heritage archive for Tamil families, part of Tamil Marabu. Families can create a memorial page, collect memories from visitors, preserve a family tree, and design a memorial book.

This document describes the current local codebase, including uncommitted billing changes. Some features depend on the memorial's package; see [Packages and billing](#packages-and-billing).

## Websites and discovery

- **Kalvettu home page:** the memorial product at `kalvettu.tamilmarabu.com`.
- **Tamil Marabu hub:** a separate home page at `tamilmarabu.com`, with a guide to Tamil rituals at `/rituals`.
- **Ritual guides:** naming ceremony, puberty ceremony, wedding preliminaries, funeral rites, 31st-day remembrance, and death anniversaries, including community differences and steps.
- **Public memorial directory:** `/memorials` lists public memorials, with links to memorial pages, books, and death notices.
- **Pricing:** `/pricing` compares packages and lists standalone and assisted services.
- **Mobile support:** public memorial pages use a hamburger menu, and book and media controls adapt to smaller screens.

## Memorial creation and editing

- Create a memorial with the person's full name, Tamil name, known-as name, gender, village, birth date, date of passing, timezone, portrait, and biography.
- Each memorial has its own URL: `/memorial/:slug`.
- Set memorial privacy to public, private, family, or invited.
- Customize the portrait: size, circle/oval/square/rectangle shape, frame, flower garlands, lamps, and background.
- Reorder public-page sections and choose whether each section starts expanded or collapsed.
- Add funeral livestream and service videos.
- The owner can delete a memorial.
- The dashboard provides separate tabs for Edit, Biography, Family, Events, Tributes, Care, Media, Kalvettu generator, History, and Billing.

## Public memorial views

- **Classic view:** a scrolling page with the portrait, a biography preview, family tree, media, tributes, and care gestures.
- **Biography page:** `/memorial/:slug/biography` shows the full life story.
- **Book view:** `/memorial/:slug?view=book` presents the memorial as paginated A5 pages.
- **Read aloud:** reads book text and plays embedded audio and video in order; reading can be stopped.
- **Book controls:** page turning with a paper sound, zoom, and text-size controls.
- **Sharing:** share memorial and tribute links, including through WhatsApp.

## Biography and Tamil typing

- Write and edit the biography from the dashboard, the public biography page (for authorized admins), or the Kalvettu designer.
- Rich-text formatting supports fonts, sizes, colours, and up to 12 biography images.
- Older `lifeHistory` text is combined with the biography and merged into it on the next save.
- Tamil input is available through an on-screen Tamil keyboard and Tanglish-to-Tamil transliteration.

## Tributes and memories

- Visitors can submit a tribute without an account at `/memorial/:slug/contribute`.
- Visitor submissions remain pending until an admin approves them. Admin-created tributes are published immediately.
- A tribute can contain formatted text, up to 3 images, and up to 2 voice or video recordings, depending on the package.
- Record voice or video in the browser, preview it, and attach it before submitting.
- Optional live transcription while recording supports Tamil, English, and Sinhala in supported browsers.
- Contributors can delete their recordings before submitting. Admins can delete individual recordings or entire tributes after submission.
- Admins can edit, approve, reject, and reorder tributes.
- Visitors can react to approved tributes with likes or prayers.
- Each tribute has adjustable text size.

## Family tree and collaboration

- Guided setup wizard for creating a family tree.
- Add parents, partners, siblings, children, and later generations, with photos, birth dates, and relationship details.
- Set birth order and reorder family members.
- Export and import the family tree; imports can merge with or replace the existing tree.
- Print the family tree on different paper sizes and orientations.
- Invite family editors to update a specific person, optionally including that person's children.
- Public family lists omit family members' email addresses.

## Media gallery

- Upload photos, videos, and voice recordings directly to cloud storage.
- Approve, unapprove, and delete gallery items. Only approved items appear publicly.
- Detect duplicate photos by file content and remove duplicates.
- View photos in an enlarged lightbox.
- Galleries are private by default and can be made public.
- Visitors request access to a private gallery by email. Admins grant or decline requests and link visitors to family members.
- Gallery access history records decisions and view counts.
- Images already published on book covers, designed pages, and death notices remain visible when the gallery itself is private.

## Care gestures

- Visitors can offer flowers, garlands, lamps, candles, prayers, incense, or leaves, with an optional name and note.
- Gestures appear immediately and animate onto the memorial portrait.
- Admins can review and delete gestures.

## Death notices

- Enable a separate death notice page at `/memorial/:slug/death-notice`.
- Basic notices support headings in Tamil, English, or another language, plus a message.
- Premium notices add newspaper details, photos, and PDF documents.
- Share on WhatsApp, copy the link, or print the notice.

## Events, RSVPs, and attendance

- Create, edit, and delete events for the 31st day, death anniversaries, birthday remembrances, or custom occasions.
- Add event times, locations, descriptions, guest lists, important guests, and photos.
- Share invitations through WhatsApp and direct RSVP links.
- Guests can respond as attending, maybe, or not attending, and include guest counts and notes.
- Send manual email reminders and enable automatic reminders 7 days and 1 day before an event.
- Venue check-in through a QR code, with optional location verification based on distance from the venue.
- Export RSVPs and venue sign-ins as CSV.
- The Events section is currently hidden on the public memorial page. Invitees use direct RSVP links.

## Kalvettu book designer and exports

- Design the front cover, inner cover, and back cover.
- Edit chapters for the family dedication (சமர்ப்பணம்), memorial profile and திதி வெண்பா, hymns, biography, tributes, Tamil and English acknowledgements, hometown heritage (ஊர்ச்சிறப்பு), closing note, and family tree.
- Reorder chapters and add custom pages.
- Use a freeform A5 canvas to position text and images, or use the portrait template for the memorial profile page.
- Choose parchment backgrounds, frames, and deity artwork, using built-in or uploaded images.
- Select and order the photos and tributes included in the book.
- Long biographies, tributes, and hymns automatically continue onto additional pages.
- Configure page numbers at the top or bottom, or hide them on individual pages.
- Preview pages as they will appear in the online book.
- Print or save the book as PDF, and download it as a Word (`.docx`) document.
- Generate a QR code for sharing the memorial book.

## Shared hymn library

- Reuse Tamil hymns and devotional texts across memorials.
- Propose new hymns or corrections.
- A curator approves or rejects proposals; curator changes apply immediately.

## Accounts, administration, and history

- First-time setup creates the owner account.
- Admin login, password change, and password reset by email.
- Invite additional admins, resend invitations, change their permissions, and remove admins.
- Grant invited admins access per memorial to memorial details, family, tributes, and media.
- History shows who created, edited, deleted, approved, declined, or reordered memorial content, and when.

## Packages and billing

| Package | Price | Main inclusions |
| --- | --- | --- |
| Remembrance | Free forever | Memorial page, biography, written tributes, care gestures, basic death notice, up to 10 family members |
| Family | USD 49 one-time, 10 years | Adds portrait decoration, image/audio/video tributes, media gallery, events and RSVPs, venue check-in, family editor invitations, premium death notice, history; 1 GB storage, 200 gallery photos, 250 family members, 3 extra admins |
| Kalvettu | USD 99 one-time, 10 years | Adds the full book designer, print-ready PDF, memorial book QR code, and funeral videos; 3 GB storage, 500 gallery photos, 1,000 family members, 10 extra admins |

- Choose a package and pay through Stripe Checkout. Paid features unlock after Stripe confirms payment.
- Billing shows the current package, hosting status, limits, and usage.
- Upgrade quotes and package recommendations help owners choose a package.
- Backend support exists for complimentary grants and preserving access for older memorials.

## Hidden, coming soon, and planned

- **Events on the public memorial:** currently hidden; direct event links still work.
- **Standalone services:** individual purchases such as extra storage, gallery storage, and separate book services are marked coming soon and cannot be purchased separately.
- **Physical products and personalised assistance:** printed books, QR plaques, assisted memorial creation, and assisted book design are coming soon.
- **Legacy package:** exists for compatibility and is not offered as a public package.
- **Other Tamil Marabu products:** Smaranam, Memories, Recipes, Bridge, and Matrimony are documented as separate planned products.

## Technical overview

- Frontend: Next.js, deployed to Vercel.
- Backend: NestJS, deployed to AWS App Runner.
- Data and services: Amazon DynamoDB for records, Amazon S3 for media, Amazon SES for email, and Stripe for payments.
