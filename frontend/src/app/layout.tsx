import type { Metadata, Viewport } from "next";
import {
  Anek_Tamil,
  Cormorant_Garamond,
  Geist,
  Kavivanar,
  Lora,
  Merriweather,
  Noto_Sans_Tamil,
  Noto_Serif_Tamil,
  Playfair_Display,
  Tiro_Tamil,
} from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const notoSerifTamil = Noto_Serif_Tamil({
  variable: "--font-noto-serif-tamil",
  subsets: ["tamil", "latin"],
  weight: ["400", "600", "700"],
});

const notoSansTamil = Noto_Sans_Tamil({
  variable: "--font-noto-sans-tamil",
  subsets: ["tamil", "latin"],
  weight: ["400", "600", "700"],
});

const tiroTamil = Tiro_Tamil({
  variable: "--font-tiro-tamil",
  subsets: ["tamil", "latin"],
  weight: ["400"],
});

const anekTamil = Anek_Tamil({
  variable: "--font-anek-tamil",
  subsets: ["tamil", "latin"],
  weight: ["400", "600", "700"],
});

const kavivanar = Kavivanar({
  variable: "--font-kavivanar",
  subsets: ["tamil", "latin"],
  weight: ["400"],
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const merriweather = Merriweather({
  variable: "--font-merriweather",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const fontVars = [
  geistSans.variable,
  notoSerifTamil.variable,
  notoSansTamil.variable,
  tiroTamil.variable,
  anekTamil.variable,
  kavivanar.variable,
  playfairDisplay.variable,
  merriweather.variable,
  lora.variable,
  cormorant.variable,
].join(" ");

export const metadata: Metadata = {
  title: "Kalvettu · Tamil Marabu",
  description: "A digital memory book for Sri Lankan Tamil heritage and memorials",
  applicationName: "Kalvettu",
  appleWebApp: {
    capable: true,
    title: "Kalvettu",
    statusBarStyle: "default",
  },
  icons: {
    apple: [{ url: "/pwa/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Kalvettu · Tamil Marabu",
    description: "A digital memory book for Sri Lankan Tamil heritage and memorials",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#7f1d1d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${fontVars} antialiased`}>{children}</body>
    </html>
  );
}
