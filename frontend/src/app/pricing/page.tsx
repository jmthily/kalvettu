"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Navbar, SiteFooter } from "@/components/Navbar";
import {
  PackageUpgradeRecommendation,
  type PackageRecommendationPayload,
} from "@/components/PackageUpgradeRecommendation";
import { api } from "@/lib/api";
import {
  PUBLIC_PLAN_ORDER,
  PLANS,
  type PlanId,
} from "@/lib/plans";

type Lang = "en" | "ta";

type CataloguePlan = {
  id: PlanId;
  nameEn: string;
  nameTa: string;
  descriptionEn: string;
  descriptionTa: string;
  priceMinor: number;
  annualPriceMinor?: number;
  oneTimePriceMinor?: number;
  hostingYears: number;
  limits: {
    storageBytes: number;
    galleryPhotos: number;
    familyTreeMembers: number;
    extraAdmins: number;
    memorialSlots: number;
  };
  active: boolean;
  comingSoon?: boolean;
  recommended?: boolean;
};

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

function formatBytes(bytes: number): string {
  if (bytes <= 25 * 1024 * 1024) return "Portrait only";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb % 1 === 0 ? gb.toFixed(0) : gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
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
      "Memorial packages for long-term preservation, standalone services for what the family needs, and personalised assistance when you want professional help.",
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
    recommended: "Flagship",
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
    standalonesTitle: "Standalone services",
    standalonesPurpose: "Purchase only what the family needs",
    standalonesStart: "USD 4.99",
    standalonesLead:
      "Purchase only what the family needs. Starting from USD 4.99.",
    standalonesSub:
      "Select individual services without upgrading your whole package. After you sign in, services already included in that memorial package cannot be purchased again. If a package covers your selection for less, we will recommend it.",
    assistanceTitle: "Personalised assistance",
    assistancePurpose:
      "Professional help creating memorials, books and videos",
    assistanceStart: "USD 29.99",
    assistanceLead:
      "Professional help creating memorials, books and videos. Starting from USD 29.99.",
    assistanceSub:
      "Ask our team to create the memorial, book, or video with you. These services are being prepared and are not available to order yet.",
    fromPrice: "from",
    quotation: "Quotation",
    retention:
      "After paid hosting ends: 30-day grace, then Remembrance basics remain. Premium content stays readable for a 12-month recovery window. Automatic permanent deletion is disabled until policy approval.",
    footnote:
      "Prices are draft USD amounts. Stripe Checkout is not live yet — bank transfer / manual card remain available in the dashboard.",
  },
  ta: {
    eyebrow: "நினைவுகள் எப்போதும் இலவசம்",
    title: "கல்வெட்டு விலைகள்",
    subtitle:
      "நீண்டகால பாதுகாப்புக்கான நினைவு தொகுப்புகள், குடும்பத்திற்கு தேவையான தனி சேவைகள், தொழில்முறை உதவி தேவைப்படும்போது தனிப்பயன் உதவி.",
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
    recommended: "முதன்மை",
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
    standalonesTitle: "தனி சேவைகள்",
    standalonesPurpose: "குடும்பத்திற்கு தேவையானதை மட்டும் வாங்குதல்",
    standalonesStart: "USD 4.99",
    standalonesLead:
      "குடும்பத்திற்கு தேவையானதை மட்டும் வாங்குதல். தொடக்க விலை USD 4.99.",
    standalonesSub:
      "முழு தொகுப்பை மேம்படுத்தாமல் தனி சேவைகளை தேர்வு செய்யலாம். உள்நுழைந்த பிறகு, அந்த நினைவின் தொகுப்பில் ஏற்கனவே உள்ள சேவைக்கு மீண்டும் கட்டணம் இல்லை. தொகுப்பு குறைந்த விலையில் அனைத்தையும் தந்தால் பரிந்துரைப்போம்.",
    assistanceTitle: "தனிப்பயன் உதவி",
    assistancePurpose:
      "நினைவுகள், புத்தகங்கள் மற்றும் காணொளிகளை உருவாக்க தொழில்முறை உதவி",
    assistanceStart: "USD 29.99",
    assistanceLead:
      "நினைவுகள், புத்தகங்கள் மற்றும் காணொளிகளை உருவாக்க தொழில்முறை உதவி. தொடக்க விலை USD 29.99.",
    assistanceSub:
      "நினைவு, புத்தகம் அல்லது காணொளியை எங்களுடன் உருவாக்க எங்கள் குழுவை கேளுங்கள். இந்த சேவைகள் தயாராகின்றன; இப்போது ஆர்டர் செய்ய முடியாது.",
    fromPrice: "முதல்",
    quotation: "விலைப்புள்ளி",
    retention:
      "கட்டண காலம் முடிந்த பிறகு: 30 நாள் கருணை காலம்; நினைவுகள் அடிப்படை நீடிக்கும். தானியங்கி நிரந்தர நீக்கம் அனுமதி இல்லாமல் இயங்காது.",
    footnote:
      "விலைகள் வரைவு USD. Stripe இன்னும் இயங்கவில்லை — டாஷ்போர்டில் வங்கி பரிமாற்றம் கிடைக்கும்.",
  },
};

export default function PricingPage() {
  const [lang, setLang] = useState<Lang>("en");
  const interval = "one_time" as const;
  const [remotePlans, setRemotePlans] = useState<CataloguePlan[] | null>(null);
  const [standalones, setStandalones] = useState<StandaloneProduct[]>([]);
  const [assistance, setAssistance] =
    useState<StandaloneProduct[]>(FALLBACK_ASSISTANCE);
  const [selectedStandaloneIds, setSelectedStandaloneIds] = useState<string[]>(
    []
  );
  const [recommendation, setRecommendation] =
    useState<PackageRecommendationPayload | null>(null);

  useEffect(() => {
    api.billing
      .catalogue()
      .then((cat) => {
        const plans = (cat.plans as CataloguePlan[]) ?? [];
        setRemotePlans(plans);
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
      .catch(() => setRemotePlans(null));
  }, []);

  const t = copy[lang];

  useEffect(() => {
    if (selectedStandaloneIds.length === 0) {
      setRecommendation(null);
      return;
    }
    let cancelled = false;
    api.billing
      .recommendPackage({
        productIds: selectedStandaloneIds,
        billingInterval: interval,
      })
      .then((result) => {
        if (!cancelled) setRecommendation(result);
      })
      .catch(() => {
        if (!cancelled) setRecommendation(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStandaloneIds, interval]);

  function toggleStandalone(productId: string, enabled: boolean) {
    if (!enabled) return;
    setSelectedStandaloneIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  }

  const cards = useMemo(() => {
    if (remotePlans?.length) {
      return [...remotePlans]
        .filter((plan) => PUBLIC_PLAN_ORDER.includes(plan.id))
        .sort(
          (a, b) => PUBLIC_PLAN_ORDER.indexOf(a.id) - PUBLIC_PLAN_ORDER.indexOf(b.id)
        );
    }
    return PUBLIC_PLAN_ORDER.map((id) => {
      const p = PLANS[id];
      return {
        id,
        nameEn: p.name,
        nameTa: p.nameTa,
        descriptionEn: p.tagline,
        descriptionTa: p.tagline,
        priceMinor: Math.round(p.priceOneTimeUsd * 100),
        annualPriceMinor: Math.round(p.priceAnnualUsd * 100),
        oneTimePriceMinor: Math.round(p.priceOneTimeUsd * 100),
        hostingYears: p.hostingYears,
        limits: {
          storageBytes:
            id === "free"
              ? 25 * 1024 * 1024
              : id === "family"
                ? 1024 * 1024 * 1024
                : id === "kalvettu"
                  ? 3 * 1024 * 1024 * 1024
                  : 10 * 1024 * 1024 * 1024,
          galleryPhotos: p.maxMediaPhotos,
          familyTreeMembers: p.maxFamilyTreeMembers,
          extraAdmins: Math.max(0, p.maxAdmins - 1),
          memorialSlots: p.maxMemorials,
        },
        active: p.active,
        comingSoon: p.comingSoon,
        recommended: p.recommended,
      } satisfies CataloguePlan;
    });
  }, [remotePlans]);

  function displayPrice(plan: CataloguePlan): number {
    if (plan.id === "free") return 0;
    return plan.oneTimePriceMinor ?? plan.priceMinor;
  }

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

          <div className="mt-12">
            <h2 className="font-serif text-2xl text-maroon-800">
              {t.packagesTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">
              {t.packagesLead}
            </p>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {cards.map((plan) => {
              const disabled = Boolean(plan.comingSoon);
              const flagship = Boolean(plan.recommended);
              const price = displayPrice(plan);
              return (
                <article
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl border p-5 ${
                    flagship && !disabled
                      ? "border-maroon-600 bg-white shadow-md ring-2 ring-maroon-600/20"
                      : disabled
                        ? "border-stone-200 bg-stone-50/80"
                        : "border-stone-200 bg-white"
                  }`}
                >
                  {flagship && !disabled && (
                    <span className="absolute -top-2.5 left-4 rounded-full bg-maroon-700 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      {t.recommended}
                    </span>
                  )}
                  {disabled && (
                    <span className="absolute -top-2.5 right-4 rounded-full bg-stone-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      {t.comingSoon}
                    </span>
                  )}
                  <h2 className="font-serif text-xl text-maroon-900">
                    {lang === "ta" ? plan.nameTa : plan.nameEn}
                  </h2>
                  <p className="mt-1 text-sm text-stone-500">
                    {lang === "ta" ? plan.descriptionTa : plan.descriptionEn}
                  </p>
                  <p className="mt-4 font-serif text-3xl text-stone-900">
                    {formatUsd(price)}
                    {price > 0 && (
                      <span className="ml-1 text-sm font-sans font-normal text-stone-500">
                        {t.once}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-stone-600">
                    {t.hosting}:{" "}
                    {plan.hostingYears === 0
                      ? t.forever
                      : `${plan.hostingYears} ${t.years}`}
                  </p>
                  <ul className="mt-4 space-y-2 text-sm text-stone-700">
                    {(plan.id === "free"
                      ? lang === "ta"
                        ? [
                            "சுயவிவர உருவப்படம்",
                            "வாழ்க்கை வரலாறு",
                            "எழுத்து அஞ்சலி",
                            "நினைவு அஞ்சலி சைகைகள்",
                            "10 குடும்ப மர உறுப்பினர்கள்",
                            "1 நினைவு",
                          ]
                        : [
                            "Profile portrait",
                            "Life biography",
                            "Written tributes",
                            "Memorial gestures",
                            "10 family tree members",
                            "1 memorial",
                          ]
                      : plan.id === "family"
                        ? lang === "ta"
                          ? [
                              "1 GB சேமிப்பு",
                              "200 கேலரி படங்கள்",
                              "ஒலி மற்றும் காணொளி அஞ்சலி",
                              "250 குடும்ப மர உறுப்பினர்கள்",
                              "3 கூடுதல் நிர்வாகிகள்",
                              "இறுதிச் சடங்கு இட QR",
                              "மரண அறிவிப்பு",
                              "1 நினைவு",
                            ]
                          : [
                              "1 GB storage",
                              "200 gallery photos",
                              "Voice and video tributes",
                              "250 family tree members",
                              "3 extra admins",
                              "Funeral venue QR",
                              "Premium death notice",
                              "1 memorial",
                            ]
                      : plan.id === "kalvettu"
                        ? lang === "ta"
                          ? [
                              "முழு டிஜிட்டல் கல்வெட்டு",
                              "3 GB சேமிப்பு",
                              "500 கேலரி படங்கள்",
                              "1,000 குடும்ப மர உறுப்பினர்கள்",
                              "10 கூடுதல் நிர்வாகிகள்",
                              "டிஜிட்டல் நினைவு புத்தகம்",
                              "அச்சுக்குத் தயாரான PDF",
                              "நிரந்தர நினைவு QR",
                              "1 நினைவு",
                            ]
                          : [
                              "Complete digital Kalvettu",
                              "3 GB storage",
                              "500 gallery photos",
                              "1,000 family tree members",
                              "10 extra admins",
                              "Digital memorial book",
                              "Print-ready PDF",
                              "Permanent memorial QR",
                              "1 memorial",
                            ]
                        : [
                            `${t.storage}: ${formatBytes(plan.limits.storageBytes)}`,
                            `${t.photos}: ${plan.limits.galleryPhotos.toLocaleString()}`,
                            `${t.tree}: ${plan.limits.familyTreeMembers.toLocaleString()}`,
                            `${t.admins}: ${plan.limits.extraAdmins}`,
                            `${t.memorials}: ${plan.limits.memorialSlots}`,
                          ]
                    ).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-1 flex-col justify-end gap-2">
                    {disabled ? (
                      <span className="rounded-lg border border-stone-300 px-4 py-2.5 text-center text-sm text-stone-500">
                        {t.comingSoon}
                      </span>
                    ) : plan.id === "free" ? (
                      <Link
                        href="/setup"
                        className="rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2.5 text-center text-sm font-medium text-maroon-900 hover:bg-maroon-100"
                      >
                        {t.ctaStart}
                      </Link>
                    ) : (
                      <Link
                        href="/login"
                        className={`rounded-lg px-4 py-2.5 text-center text-sm font-medium text-white ${
                          flagship
                            ? "bg-maroon-700 hover:bg-maroon-800"
                            : "bg-maroon-800/90 hover:bg-maroon-800"
                        }`}
                      >
                        {t.ctaSignIn}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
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
                {standalones.map((s) => {
                  const selectable = Boolean(s.active) && !s.comingSoon;
                  const checked = selectedStandaloneIds.includes(s.productId);
                  return (
                    <li key={s.productId}>
                      <label
                        className={`flex h-full cursor-pointer flex-col rounded-xl border px-4 py-3 ${
                          checked
                            ? "border-maroon-500 bg-maroon-50/70 ring-1 ring-maroon-500/20"
                            : "border-stone-200 bg-white"
                        } ${selectable ? "" : "cursor-not-allowed opacity-70"}`}
                      >
                        <span className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            disabled={!selectable}
                            onChange={() =>
                              toggleStandalone(s.productId, selectable)
                            }
                          />
                          <span className="font-medium text-maroon-900">
                            {lang === "ta" ? s.nameTa : s.nameEn}
                            {s.comingSoon ? (
                              <span className="ml-2 text-xs font-normal text-stone-500">
                                ({t.comingSoon})
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <span className="mt-1 pl-6 text-xs text-stone-500">
                          {lang === "ta" ? s.descriptionTa : s.descriptionEn}
                        </span>
                        <span className="mt-2 pl-6 text-sm text-stone-800">
                          {formatStandalonePrice(
                            s,
                            lang,
                            t.fromPrice,
                            t.quotation
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <PackageUpgradeRecommendation
                result={recommendation}
                lang={lang}
                chooseHref="/login"
              />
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
