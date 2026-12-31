# Kalvettu on iPhone and Android

Kalvettu is a **web app** (Next.js on Vercel). You do not need to rewrite the product to reach phones. There are two practical paths:

| Path | What users get | App Store / Play Store | Effort |
|------|----------------|----------------------|--------|
| **PWA (installed web app)** | Icon on home screen, opens full-screen like an app | No store listing (install from browser) | **Done in repo** — deploy frontend |
| **Store app (Capacitor)** | Download from Apple App Store and Google Play | Yes | Medium — accounts, builds, review |

Both paths keep using the same API (`api.tamilmarabu.com`), Stripe, voice/video tributes, and book view.

---

## 1. Progressive Web App (recommended first step)

### What we added

- `frontend/src/app/manifest.ts` — install metadata (name, colours, icons).
- `frontend/public/pwa/icon-{180,192,512}.png` — home-screen icons.
- `frontend/src/app/layout.tsx` — theme colour and Apple “web app” meta.
- `frontend/src/components/InstallAppHint.tsx` — short install hint on the Kalvettu home page (mobile).

### Deploy

1. Push and **redeploy Vercel** (`frontend/`).
2. Site must be served over **HTTPS** (production already is).

### How users install

**Android (Chrome)**

1. Open `https://kalvettu.tamilmarabu.com`.
2. Tap **Install app** in the banner or browser menu, or use the hint on the home page.

**iPhone / iPad (Safari)**

1. Open the same URL in **Safari** (install from Chrome on iOS is limited).
2. Tap **Share** → **Add to Home Screen**.
3. Open Kalvettu from the new icon.

**Admin / memorial work**

- Log in inside the installed app the same way as in the browser.
- Microphone and camera (tribute recording) require HTTPS and user permission — already required on the web.

### PWA limitations (know before promising “an app”)

- No Apple App Store or Google Play listing.
- **Push notifications** are not set up (would need extra backend + Apple/Google setup).
- Offline use is limited; memorial content needs the API.
- iOS updates to the site appear after users refresh; no forced update through a store.

### Optional improvements later

- Replace icons in `frontend/public/pwa/` with a proper Kalvettu brand mark (192 and 512 px PNG).
- Add a light **service worker** for faster repeat visits (not full offline memorial).
- Show `InstallAppHint` on the dashboard after login.

---

## 2. App Store and Google Play (Capacitor)

To publish **Kalvettu** in the stores while keeping one codebase, wrap the **live site** in [Capacitor](https://capacitorjs.com/):

```
Phone app (thin native shell)
    → loads https://kalvettu.tamilmarabu.com
    → same Next.js UI + NestJS API
```

### Why Capacitor (not a full rewrite)

- Memorial, book designer, billing, and media flows stay in Next.js.
- Fixes ship on Vercel; store apps only need a rebuild when native config changes.
- Alternative: **Expo / React Native** = new UI — not recommended for this project today.

### High-level steps

1. **Accounts**
   - [Apple Developer Program](https://developer.apple.com/programs/) (annual fee).
   - [Google Play Console](https://play.google.com/console) (one-time registration).

2. **Create a `mobile/` package** (sibling to `frontend/`, not inside it):

   ```bash
   cd kalvettu
   npm init -y --prefix mobile
   cd mobile
   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
   npx cap init "Kalvettu" com.tamilmarabu.kalvettu --web-dir=dist
   ```

3. **Point the shell at production** (in `mobile/capacitor.config.ts`):

   ```ts
   import type { CapacitorConfig } from "@capacitor/cli";

   const config: CapacitorConfig = {
     appId: "com.tamilmarabu.kalvettu",
     appName: "Kalvettu",
     webDir: "dist",
     server: {
       url: "https://kalvettu.tamilmarabu.com",
       cleartext: false,
     },
   };

   export default config;
   ```

   `webDir` can be a minimal placeholder folder; the app loads the remote URL.

4. **Add platforms and open IDE**

   ```bash
   mkdir -p dist && echo '<!DOCTYPE html><title>Kalvettu</title>' > dist/index.html
   npx cap add ios
   npx cap add android
   npx cap open ios      # Xcode
   npx cap open android  # Android Studio
   ```

5. **Native permissions** (for tribute voice/video, photos):

   - **iOS** `Info.plist`: `NSCameraUsageDescription`, `NSMicrophoneUsageDescription`, `NSPhotoLibraryUsageDescription`.
   - **Android** `AndroidManifest.xml`: `CAMERA`, `RECORD_AUDIO`, `READ_MEDIA_*` as needed.

6. **API / CORS**

   - App origin is still your HTTPS site; existing `CORS_ORIGIN` on App Runner should include `https://kalvettu.tamilmarabu.com`.
   - Test login, tribute upload, and Stripe Checkout inside the WebView.

7. **Build and submit**

   - iOS: archive in Xcode → App Store Connect → TestFlight → review.
   - Android: signed AAB → Play Console → internal testing → production.

### Store listing assets

Prepare outside the repo:

- App name, short description, privacy policy URL (required).
- Screenshots (6.7", 6.5", iPad if supporting tablets; phone + 7" tablet for Android).
- Content rating questionnaire (memorial / user-generated content).

### Privacy policy

Memorials, tributes, and media are user-generated. Store review expects a **privacy policy** URL explaining data collection, storage (AWS), and account deletion.

---

## 3. Choosing a path

| Goal | Do this |
|------|---------|
| Families install from a link this month | **PWA** — redeploy Vercel |
| Marketing “Download on the App Store” | **Capacitor** + store accounts |
| Both | Ship PWA now; add Capacitor when store assets and policy are ready |

---

## 4. Checklist after any mobile launch

- [ ] Login and admin invite on a real iPhone and Android device.
- [ ] Public tribute: record voice/video, attach, submit.
- [ ] Memorial book view: turn pages, zoom, print/PDF.
- [ ] Stripe Checkout from Billing (opens in WebView or system browser — verify on device).
- [ ] Private media gallery: request access flow on mobile.

For deploy rules (Vercel vs App Runner), see `docs/kalvettu-steering-spec.md`.