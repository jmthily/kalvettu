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
};

function formatUsd(minor: number): string {
  if (minor === 0) return "FREE";
  const major = minor / 100;
  return `USD ${major % 1 === 0 ? major.toFixed(0) : major.toFixed(2)}`;
}

function formatBytes(bytes: number): string {
  if (bytes <= 25 * 1024 * 1024) return "Portrait only";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb % 1 === 0 ? gb.toFixed(0) : gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}

const copy = {
  en: {
    eyebrow: "Remembrance is free forever",
    title: "Kalvettu pricing",
    subtitle:
      "Three packages: Remembrance free forever, Family USD 49, and Kalvettu USD 99 for 10 years. Add-ons are optional.",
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
    standalonesTitle: "Standalone services",
    standalonesSub:
      "Select individual services without upgrading your whole package. If a package covers your selection for less, we will recommend it.",
    retention:
      "After paid hosting ends: 30-day grace, then Remembrance basics remain. Premium content stays readable for a 12-month recovery window. Automatic permanent deletion is disabled until policy approval.",
    footnote:
      "Prices are draft USD amounts. Stripe Checkout is not live yet — bank transfer / manual card remain available in the dashboard.",
  },
  ta: {
    eyebrow: "நினைவுகள் எப்போதும் இலவசம்",
    title: "கல்வெட்டு விலைகள்",
    subtitle:
      "மூன்று தொகுப்புகள்: நினைவுகள் இலவசம், குடும்பம் USD 49, கல்வெட்டு USD 99 · 10 ஆண்டுகள். தனி சேவைகள் விருப்பம்.",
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
    standalonesTitle: "தனி சேவைகள்",
    standalonesSub:
      "முழு தொகுப்பை மேம்படுத்தாமல் தனி சேவைகளை தேர்வு செய்யலாம். தொகுப்பு குறைந்த விலையில் அனைத்தையும் தந்தால் பரிந்துரைப்போம்.",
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
        setStandalones(
          ((cat as { standalones?: StandaloneProduct[] }).standalones ?? []).filter(
            (s) => s.active && !s.comingSoon
          )
        );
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

          <div className="mt-10 grid gap-5 md:grid-cols-3">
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
                          {formatUsd(s.prices?.oneTime?.priceMinor ?? 0)}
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

          <p className="mt-8 text-sm text-stone-600">{t.retention}</p>
          <p className="mt-2 text-xs text-stone-500">{t.footnote}</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
