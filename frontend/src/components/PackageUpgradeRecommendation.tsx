"use client";

import Link from "next/link";

export type PackageRecommendationPayload = {
  standaloneTotalMinor: number;
  selected: Array<{
    productId: string;
    nameEn: string;
    nameTa: string;
    priceMinor: number;
  }>;
  recommendation: {
    packageId: string;
    nameEn: string;
    nameTa: string;
    billingInterval: "annual" | "one_time";
    priceMinor: number;
    hostingYears: number;
    savingsMinor: number;
    extras: {
      familyTreeMembers: number;
      extraAdmins: number;
      storageBytes: number;
      galleryPhotos: number;
      hostingYears: number;
    };
  } | null;
};

function formatUsd(minor: number): string {
  const major = minor / 100;
  return `USD ${major % 1 === 0 ? major.toFixed(0) : major.toFixed(2)}`;
}

function formatBytes(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb % 1 === 0 ? gb.toFixed(0) : gb.toFixed(1)} GB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

type Props = {
  result: PackageRecommendationPayload | null;
  lang?: "en" | "ta";
  chooseHref?: string;
  chooseLabel?: string;
};

export function PackageUpgradeRecommendation({
  result,
  lang = "en",
  chooseHref = "/login",
  chooseLabel,
}: Props) {
  if (!result || result.selected.length === 0) return null;

  const rec = result.recommendation;
  const ta = lang === "ta";

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <h3 className="font-serif text-lg text-maroon-800">
          {ta ? "உங்கள் தனி சேவைகள்" : "Your standalone selection"}
        </h3>
        <ul className="mt-3 space-y-2 text-sm text-stone-800">
          {result.selected.map((item) => (
            <li
              key={item.productId}
              className="flex items-start justify-between gap-3"
            >
              <span>{ta ? item.nameTa : item.nameEn}</span>
              <span className="shrink-0 tabular-nums">
                {formatUsd(item.priceMinor)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center justify-between border-t border-stone-200 pt-3 text-sm font-medium text-stone-900">
          <span>{ta ? "தனி சேவை மொத்தம்" : "Standalone total"}</span>
          <span className="tabular-nums">
            {formatUsd(result.standaloneTotalMinor)}
          </span>
        </p>
      </section>

      {rec ? (
        <section className="rounded-xl border border-maroon-300 bg-maroon-50/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-maroon-700">
            {ta ? "சிறந்த மதிப்பு" : "Better value"}
          </p>
          <h3 className="mt-1 font-serif text-xl text-maroon-900">
            {ta ? rec.nameTa : rec.nameEn}
            {" — "}
            {formatUsd(rec.priceMinor)}
            {rec.billingInterval === "annual"
              ? ta
                ? " / ஆண்டு"
                : " / year"
              : ta
                ? " ஒருமுறை"
                : " once"}
          </h3>
          <p className="mt-2 text-sm text-stone-700">
            {ta
              ? "நீங்கள் தேர்ந்தெடுத்த அனைத்தும், மேலும் கூடுதல் வசதிகளும் இதில் அடங்கும்."
              : "Get everything in your selection, plus more memorial features."}
          </p>
          <ul className="mt-3 space-y-1 text-sm text-stone-800">
            <li>
              {ta ? "குடும்ப மர உறுப்பினர்கள்" : "Family tree members"}:{" "}
              {rec.extras.familyTreeMembers.toLocaleString()}
            </li>
            <li>
              {ta ? "கூடுதல் நிர்வாகிகள்" : "Additional administrators"}:{" "}
              {rec.extras.extraAdmins}
            </li>
            <li>
              {ta ? "சேமிப்பு" : "Storage"}: {formatBytes(rec.extras.storageBytes)}
            </li>
            <li>
              {ta ? "ஹோஸ்டிங்" : "Memorial hosting"}: {rec.extras.hostingYears}{" "}
              {rec.extras.hostingYears === 1
                ? ta
                  ? "ஆண்டு"
                  : "year"
                : ta
                  ? "ஆண்டுகள்"
                  : "years"}
            </li>
          </ul>
          <p className="mt-3 text-sm font-medium text-maroon-900">
            {ta ? "நீங்கள் சேமிப்பது" : "You save"} {formatUsd(rec.savingsMinor)}
          </p>
          <Link
            href={chooseHref}
            className="mt-4 inline-flex rounded-lg bg-maroon-700 px-4 py-2 text-sm font-medium text-white hover:bg-maroon-800"
          >
            {chooseLabel ??
              (ta ? "இந்த தொகுப்பை தேர்வு செய்க" : "Choose this package")}
          </Link>
        </section>
      ) : (
        <section className="rounded-xl border border-stone-200 bg-cream-50 p-4 text-sm text-stone-600">
          {ta
            ? "இந்த தேர்வுக்கு தனி சேவைகளே தற்போது சிறந்த விலை. மேலும் சேவைகளை சேர்த்தால் தொகுப்பு பரிந்துரை தோன்றலாம்."
            : "Standalone services are the better price for this selection. Add more services and we will recommend a package if it becomes better value."}
        </section>
      )}
    </div>
  );
}
