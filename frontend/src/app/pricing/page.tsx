"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar, SiteFooter } from "@/components/Navbar";
import { PlanPackageCards } from "@/components/PlanPackageCards";
import { api } from "@/lib/api";
import {
  PACKAGE_SERVICE_COVERAGE,
  coverageCellLabel,
} from "@/lib/package-service-coverage";

type Lang = "en" | "ta";

type StandaloneProduct = {
  productId: string;
  nameEn: string;
  nameTa: string;
  descriptionEn: string;
  descriptionTa: string;
  prices?: {
    oneTime?: { priceMinor: number; validityDays?: number };
  };
  active: boolean;
  comingSoon?: boolean;
  priceFrom?: boolean;
  quoteOnly?: boolean;
};

function formatUsd(minor: number): string {
  if (minor === 0) return "FREE";
  const major = minor / 100;
  return `USD ${major % 1 === 0 ? major.toFixed(0) : major.toFixed(2)}`;
}

function formatStandalonePrice(
  product: StandaloneProduct,
  lang: Lang,
  fromLabel: string,
  quoteLabel: string
): string {
  if (product.quoteOnly) return quoteLabel;
  const price = formatUsd(product.prices?.oneTime?.priceMinor ?? 0);
  if (!product.priceFrom) return price;
  return lang === "ta" ? `${price} ${fromLabel}` : `${fromLabel} ${price}`;
}

function isAssistanceProduct(productId: string): boolean {
  return productId.startsWith("assisted_");
}

const FALLBACK_ASSISTANCE: StandaloneProduct[] = [
  {
    productId: "assisted_memorial_creation",
    nameEn: "Personalised memorial creation",
    nameTa: "தனிப்பயன் நினைவு உருவாக்கம்",
    descriptionEn: "Professional help creating a memorial.",
    descriptionTa: "நினைவை உருவாக்க தொழில்முறை உதவி.",
    prices: { oneTime: { priceMinor: 2999 } },
    active: false,
    comingSoon: true,
  },
  {
    productId: "assisted_book_design",
    nameEn: "Personalised book design",
    nameTa: "தனிப்பயன் புத்தக வடிவமைப்பு",
    descriptionEn: "Professional help designing a memorial book.",
    descriptionTa: "நினைவு புத்தகத்தை வடிவமைக்க தொழில்முறை உதவி.",
    prices: { oneTime: { priceMinor: 4999 } },
    active: false,
    comingSoon: true,
  },
];

const copy = {
  en: {
    eyebrow: "Remembrance is free forever",
    title: "Kalvettu pricing",
    subtitle:
      "Memorial packages for long-term preservation. Standalone services and personalised assistance are coming soon.",
    ctaStart: "Start free",
    ctaSignIn: "Sign in",
    hosting: "Hosting",
    years: "years",
    forever: "Forever",
    year: "year",
    storage: "Storage",
    photos: "Gallery photos",
    tree: "Family tree members",
    admins: "Extra admins",
    memorials: "Memorials",
    comingSoon: "Coming soon",
    recommended: "Recommended",
    perYear: "/ year",
    once: "once",
    category: "Category",
    purpose: "Purpose",
    startingPrice: "Starting price",
    packagesTitle: "Memorial packages",
    packagesPurpose: "Long-term preservation of memories",
    packagesStart: "Free, USD 49, USD 99",
    packagesLead:
      "Long-term preservation of memories. Starting from Free, USD 49, USD 99.",
    coverageTitle: "What each package includes",
    coverageLead:
      "Packages include the services marked Included. Standalone services, extra storage, and personalised assistance are coming soon.",
    service: "Service",
    freePlan: "Free",
    familyPlan: "Family ($49/10 yrs)",
    kalvettuPlan: "Kalvettu ($99/10 yrs)",
    standalonesTitle: "Standalone services",
    standalonesPurpose: "Individual services for what the family needs",
    standalonesStart: "Coming soon",
    standalonesLead:
      "Individual services for what the family needs. Coming soon.",
    standalonesSub:
      "These services are not available to order. Payment is only for Free, Family USD 49, or Kalvettu USD 99.",
    assistanceTitle: "Personalised assistance",
    assistancePurpose:
      "Professional help creating memorials, books and videos",
    assistanceStart: "Coming soon",
    assistanceLead:
      "Professional help creating memorials, books and videos. Coming soon.",
    assistanceSub:
      "Ask our team to create the memorial, book, or video with you. These services are not available to order.",
    fromPrice: "from",
    quotation: "Quotation",
    retention:
      "After paid hosting ends: 30-day grace, then Remembrance basics remain. Premium content stays readable for a 12-month recovery window. Automatic permanent deletion is disabled until policy approval.",
    footnote:
      "Payment is only for the three memorial packages, through Stripe Checkout in the dashboard. Standalone services and personalised assistance cannot be purchased.",
  },
  ta: {
    eyebrow: "நினைவுகள் எப்போதும் இலவசம்",
    title: "கல்வெட்டு விலைகள்",
    subtitle:
      "நீண்டகால பாதுகாப்புக்கான நினைவு தொகுப்புகள். தனி சேவைகளும் தனிப்பயன் உதவியும் விரைவில்.",
    ctaStart: "இலவசமாக தொடங்கு",
    ctaSignIn: "உள்நுழை",
    hosting: "ஹோஸ்டிங்",
    years: "ஆண்டுகள்",
    forever: "எப்போதும்",
    year: "ஆண்டு",
    storage: "சேமிப்பு",
    photos: "கேலரி படங்கள்",
    tree: "குடும்ப மர உறுப்பினர்கள்",
    admins: "கூடுதல் நிர்வாகிகள்",
    memorials: "நினைவுகள்",
    comingSoon: "விரைவில்",
    recommended: "பரிந்துரை",
    perYear: "/ ஆண்டு",
    once: "ஒருமுறை",
    category: "வகை",
    purpose: "நோக்கம்",
    startingPrice: "தொடக்க விலை",
    packagesTitle: "நினைவு தொகுப்புகள்",
    packagesPurpose: "நினைவுகளை நீண்டகாலம் பாதுகாத்தல்",
    packagesStart: "இலவசம், USD 49, USD 99",
    packagesLead:
      "நினைவுகளை நீண்டகாலம் பாதுகாத்தல். தொடக்க விலை: இலவசம், USD 49, USD 99.",
    coverageTitle: "ஒவ்வொரு தொகுப்பிலும் உள்ளவை",
    coverageLead:
      "உள்ளடக்கம் எனக் குறிக்கப்பட்ட சேவைகள் தொகுப்பில் உள்ளன. தனி சேவைகள், கூடுதல் சேமிப்பு, தனிப்பயன் உதவி விரைவில்.",
    service: "சேவை",
    freePlan: "இலவசம்",
    familyPlan: "குடும்பம் ($49/10 ஆண்டு)",
    kalvettuPlan: "கல்வெட்டு ($99/10 ஆண்டு)",
    standalonesTitle: "தனி சேவைகள்",
    standalonesPurpose: "குடும்பத்திற்கு தேவையான தனி சேவைகள்",
    standalonesStart: "விரைவில்",
    standalonesLead:
      "குடும்பத்திற்கு தேவையான தனி சேவைகள். விரைவில்.",
    standalonesSub:
      "இந்த சேவைகளை இப்போது ஆர்டர் செய்ய முடியாது. கட்டணம் இலவசம், குடும்பம் USD 49, அல்லது கல்வெட்டு USD 99 தொகுப்புகளுக்கு மட்டும்.",
    assistanceTitle: "தனிப்பயன் உதவி",
    assistancePurpose:
      "நினைவுகள், புத்தகங்கள் மற்றும் காணொளிகளை உருவாக்க தொழில்முறை உதவி",
    assistanceStart: "விரைவில்",
    assistanceLead:
      "நினைவுகள், புத்தகங்கள் மற்றும் காணொளிகளை உருவாக்க தொழில்முறை உதவி. விரைவில்.",
    assistanceSub:
      "நினைவு, புத்தகம் அல்லது காணொளியை எங்களுடன் உருவாக்க எங்கள் குழுவை கேளுங்கள். இந்த சேவைகளை இப்போது ஆர்டர் செய்ய முடியாது.",
    fromPrice: "முதல்",
    quotation: "விலைப்புள்ளி",
    retention:
      "கட்டண காலம் முடிந்த பிறகு: 30 நாள் கருணை காலம்; நினைவுகள் அடிப்படை நீடிக்கும். தானியங்கி நிரந்தர நீக்கம் அனுமதி இல்லாமல் இயங்காது.",
    footnote:
      "கட்டணம் மூன்று நினைவு தொகுப்புகளுக்கு மட்டும், டாஷ்போர்டில் Stripe மூலம். தனி சேவைகளையும் தனிப்பயன் உதவியையும் வாங்க முடியாது.",
  },
};

export default function PricingPage() {
  const [lang, setLang] = useState<Lang>("en");
  const [standalones, setStandalones] = useState<StandaloneProduct[]>([]);
  const [assistance, setAssistance] =
    useState<StandaloneProduct[]>(FALLBACK_ASSISTANCE);

  useEffect(() => {
    api.billing
      .catalogue()
      .then((cat) => {
        const items =
          (cat as { standalones?: StandaloneProduct[] }).standalones ?? [];
        setStandalones(
          items.filter(
            (s) =>
              !isAssistanceProduct(s.productId) &&
              (s.active || Boolean(s.comingSoon))
          )
        );
        const assisted = items.filter((s) => isAssistanceProduct(s.productId));
        if (assisted.length > 0) setAssistance(assisted);
      })
      .catch(() => setStandalones([]));
  }, []);

  const t = copy[lang];

  return (
    <>
      <Navbar />
      <main className="bg-gradient-to-b from-cream-100 via-cream-50 to-[#fffdf8]">
        <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-medium uppercase tracking-widest text-gold-600">
                {t.eyebrow}
              </p>
              <h1 className="mt-2 font-serif text-4xl text-maroon-800 sm:text-5xl">
                {t.title}
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-stone-600">
                {t.subtitle}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div
                className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-sm"
                role="group"
                aria-label="Language"
              >
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`rounded-md px-3 py-1.5 ${
                    lang === "en"
                      ? "bg-maroon-700 text-white"
                      : "text-stone-600 hover:text-maroon-800"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang("ta")}
                  className={`rounded-md px-3 py-1.5 ${
                    lang === "ta"
                      ? "bg-maroon-700 text-white"
                      : "text-stone-600 hover:text-maroon-800"
                  }`}
                  lang="ta"
                >
                  தமிழ்
                </button>
              </div>
            </div>
          </div>

          <div className="mt-12">
            <h2 className="font-serif text-2xl text-maroon-800">
              {t.packagesTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">
              {t.packagesLead}
            </p>
          </div>

          <div className="mt-6">
            <PlanPackageCards
              highlightLimit={4}
              actions={{
                free: (
                  <Link
                    href="/setup"
                    className="block rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2.5 text-center text-sm font-medium text-maroon-900 hover:bg-maroon-100"
                  >
                    {t.ctaStart}
                  </Link>
                ),
                family: (
                  <Link
                    href="/login"
                    className="block rounded-lg bg-maroon-800/90 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-maroon-800"
                  >
                    {t.ctaSignIn}
                  </Link>
                ),
                kalvettu: (
                  <Link
                    href="/login"
                    className="block rounded-lg bg-maroon-700 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-maroon-800"
                  >
                    {t.ctaSignIn}
                  </Link>
                ),
              }}
            />
          </div>

          <div className="mt-10">
            <h2 className="font-serif text-2xl text-maroon-800">
              {t.coverageTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-stone-600">
              {t.coverageLead}
            </p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-cream-50 text-stone-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t.service}</th>
                    <th className="px-4 py-3 font-medium">{t.freePlan}</th>
                    <th className="px-4 py-3 font-medium">{t.familyPlan}</th>
                    <th className="px-4 py-3 font-medium">{t.kalvettuPlan}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 text-stone-800">
                  {PACKAGE_SERVICE_COVERAGE.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium text-maroon-900">
                        {lang === "ta" ? row.nameTa : row.nameEn}
                      </td>
                      <td className="px-4 py-3">
                        {coverageCellLabel(row.free, lang)}
                      </td>
                      <td className="px-4 py-3">
                        {coverageCellLabel(row.family, lang)}
                      </td>
                      <td className="px-4 py-3">
                        {coverageCellLabel(row.kalvettu, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-cream-50 text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">{t.category}</th>
                  <th className="px-4 py-3 font-medium">{t.purpose}</th>
                  <th className="px-4 py-3 font-medium">{t.startingPrice}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-stone-800">
                <tr>
                  <td className="px-4 py-3 font-medium text-maroon-900">
                    {t.packagesTitle}
                  </td>
                  <td className="px-4 py-3">{t.packagesPurpose}</td>
                  <td className="px-4 py-3 tabular-nums">{t.packagesStart}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-maroon-900">
                    {t.standalonesTitle}
                  </td>
                  <td className="px-4 py-3">{t.standalonesPurpose}</td>
                  <td className="px-4 py-3 tabular-nums">{t.standalonesStart}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-maroon-900">
                    {t.assistanceTitle}
                  </td>
                  <td className="px-4 py-3">{t.assistancePurpose}</td>
                  <td className="px-4 py-3 tabular-nums">{t.assistanceStart}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {standalones.length > 0 && (
            <div className="mt-14">
              <h2 className="font-serif text-2xl text-maroon-800">
                {t.standalonesTitle}
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-stone-600">
                {t.standalonesLead}
              </p>
              <p className="mt-2 max-w-2xl text-sm text-stone-600">
                {t.standalonesSub}
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {standalones.map((s) => (
                  <li
                    key={s.productId}
                    className="rounded-xl border border-stone-200 bg-white px-4 py-3"
                  >
                    <p className="font-medium text-maroon-900">
                      {lang === "ta" ? s.nameTa : s.nameEn}
                      <span className="ml-2 text-xs font-normal text-stone-500">
                        ({t.comingSoon})
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {lang === "ta" ? s.descriptionTa : s.descriptionEn}
                    </p>
                    <p className="mt-2 text-sm text-stone-500">
                      {formatStandalonePrice(s, lang, t.fromPrice, t.quotation)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {assistance.length > 0 && (
            <div className="mt-14">
              <h2 className="font-serif text-2xl text-maroon-800">
                {t.assistanceTitle}
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-stone-600">
                {t.assistanceLead}
              </p>
              <p className="mt-2 max-w-2xl text-sm text-stone-600">
                {t.assistanceSub}
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {assistance.map((s) => (
                  <li
                    key={s.productId}
                    className="rounded-xl border border-stone-200 bg-white px-4 py-3"
                  >
                    <p className="font-medium text-maroon-900">
                      {lang === "ta" ? s.nameTa : s.nameEn}
                      <span className="ml-2 text-xs font-normal text-stone-500">
                        ({t.comingSoon})
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {lang === "ta" ? s.descriptionTa : s.descriptionEn}
                    </p>
                    <p className="mt-2 text-sm text-stone-800">
                      {lang === "ta"
                        ? `${formatUsd(s.prices?.oneTime?.priceMinor ?? 0)} ${t.fromPrice}`
                        : `${t.fromPrice} ${formatUsd(s.prices?.oneTime?.priceMinor ?? 0)}`}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-8 text-sm text-stone-600">{t.retention}</p>
          <p className="mt-2 text-xs text-stone-500">{t.footnote}</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
