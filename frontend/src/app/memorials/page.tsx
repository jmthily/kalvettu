"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { formatLifeDates } from "@/lib/utils";
import type { Memorial } from "@/lib/types";

export default function AllKalvettuPagesDirectory() {
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    api.memorials
      .listPublic()
      .then((rows) => setMemorials(rows))
      .catch(() => setError("Could not load Kalvettu memorial pages."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return memorials;
    return memorials.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.tamilName ?? "").toLowerCase().includes(q) ||
        (m.village ?? "").toLowerCase().includes(q)
    );
  }, [memorials, query]);

  return (
    <div className="min-h-screen bg-cream-50">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-sm text-maroon-700 underline">
            ← Home
          </Link>
        </div>

        <div className="mt-4">
          <SectionTitle
            title="All Kalvettu Memorial Pages"
            subtitle="நினைவு மலர்கள் · Browse public memorial pages, Kalvettu books, and death notices"
          />
        </div>

        <div className="mt-4">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, Tamil name, or village…"
            className="w-full max-w-md rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm shadow-sm focus:border-maroon-500 focus:outline-none"
          />
        </div>

        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="mt-8 text-sm text-stone-500">Loading Kalvettu pages…</p>
        ) : filtered.length === 0 ? (
          <p className="mt-8 text-sm text-stone-500">
            No public Kalvettu pages found.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => (
              <article
                key={m.memorialId}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex items-start gap-3.5">
                  {m.profilePhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.profilePhotoUrl}
                      alt={m.fullName}
                      className="h-16 w-16 shrink-0 rounded-full border-2 border-gold-300 object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-gold-300 bg-maroon-50 font-serif text-xl text-maroon-800">
                      {m.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="font-serif text-lg font-semibold text-maroon-900">
                      {m.fullName}
                    </h2>
                    {m.tamilName && (
                      <p className="text-sm text-stone-700">{m.tamilName}</p>
                    )}
                    <p className="mt-1 text-xs text-stone-500">
                      {formatLifeDates(m.dateOfBirth, m.dateOfPassing)}
                    </p>
                    {m.village && (
                      <p className="text-xs text-stone-500">{m.village}</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                  <Link
                    href={`/memorial/${m.slug}`}
                    className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
                  >
                    View Memorial
                  </Link>
                  <Link
                    href={`/memorial/${m.slug}?view=book`}
                    className="rounded-lg border border-gold-400 bg-cream-50 px-3 py-1.5 text-xs font-medium text-maroon-900 hover:bg-gold-50"
                  >
                    Kalvettu Book
                  </Link>
                  {m.bookConfig?.deathNotice?.enabled && (
                    <Link
                      href={`/memorial/${m.slug}/death-notice`}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      Death Notice
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
