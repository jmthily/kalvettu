import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
import {
  RITUAL_OCCASIONS,
  TRADITION_LABELS,
  type RitualTradition,
} from "@/lib/rituals-content";

const FILTERS: RitualTradition[] = ["shared", "sri_lankan", "indian"];

export default function RitualsIndexPage() {
  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-gold-600">
          தமிழ் மரபு · Rituals
        </p>
        <h1 className="mt-2 font-serif text-4xl text-maroon-800">
          Occasions & processes
        </h1>
        <p className="mt-4 max-w-2xl text-stone-600">
          Guidance for Tamil family occasions — with notes for Sri Lankan Tamil and
          Indian Tamil practice where they differ. Content grows with elder and
          community review.
        </p>
        <p className="mt-2 text-sm text-stone-500">
          தமிழ் குடும்ப நிகழ்வுகளுக்கான வழிகாட்டி — இலங்கைத் தமிழ் / இந்தியத் தமிழ்
          வேறுபாடுகளுடன்.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          {FILTERS.map((t) => (
            <span
              key={t}
              className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs text-stone-600"
            >
              {TRADITION_LABELS[t].en}
            </span>
          ))}
        </div>

        <ul className="mt-10 space-y-4">
          {RITUAL_OCCASIONS.map((r) => (
            <li key={r.slug}>
              <Link
                href={`/tamilmarabu/rituals/${r.slug}`}
                className="block rounded-xl border border-stone-200 bg-white px-5 py-4 transition hover:border-maroon-300 hover:bg-maroon-50/40"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-xl text-maroon-800">{r.name}</h2>
                  <span className="text-sm text-stone-500">{r.nameTa}</span>
                </div>
                <p className="mt-2 text-sm text-stone-600">{r.summary}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.traditions.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-cream-100 px-2 py-0.5 text-[11px] text-stone-600"
                    >
                      {TRADITION_LABELS[t].en}
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
