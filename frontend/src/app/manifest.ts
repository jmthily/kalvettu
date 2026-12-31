import type { MetadataRoute } from "next";

/**
 * Web app manifest — enables “Add to Home Screen” / installed PWA on Android and iOS.
 * @see docs/mobile-app.md
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kalvettu · Tamil Marabu",
    short_name: "Kalvettu",
    description:
      "A digital memory book for Sri Lankan Tamil heritage, memorials, and family tributes.",
    start_url: "/",
    scope: "/",
    id: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf8f5",
    theme_color: "#7f1d1d",
    lang: "en",
    categories: ["lifestyle", "social"],
    icons: [
      {
        src: "/pwa/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}