"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { formatLifeDates } from "@/lib/utils";
import type { Memorial } from "@/lib/types";

/**
 * Respectful rotational strip linking to other public Kalvettu memorial pages,
 * plus a direct link to the full `/memorials` directory.
 */
export function OtherKalvettuStrip({
  excludeSlug,
  visibleCount = 3,
}: {
  excludeSlug?: string;
  visibleCount?: number;
}) {
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    api.memorials
      .listPublic()
      .then((rows) => {
        const filtered = excludeSlug
          ? rows.filter((m) => m.slug !== excludeSlug)
          : rows;
        setMemorials(filtered);
      })
      .catch(() => {});
  }, [excludeSlug]);

  useEffect(() => {
    if (memorials.length <= visibleCount) return;
    const timer = window.setInterval(() => {
      setOffset((prev) => (prev + 1) % memorials.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [memorials.length, visibleCount]);

  const shown = useMemo(() => {
    if (memorials.length === 0) return [];
    const count = Math.min(visibleCount, memorials.length);
    const out: Memorial[] = [];
    for (let i = 0; i < count; i++) {
      out.push(memorials[(offset + i) % memorials.length]);
    }
    return out;
  }, [memorials, offset, visibleCount]);

  if (memorials.length === 0) return null;

  return (
    <section className="no-print mt-10 rounded-2xl border border-gold-300/60 bg-cream-50/90 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-gold-800">
            In Remembrance · நினைவு மலர்கள்
          </p>
          <h2 className="font-serif text-lg text-maroon-900">
            Other Kalvettu Memorial Pages
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {memorials.length > visibleCount && (
            <>
              <button
                type="button"
                aria-label="Previous memorials"
                onClick={() =>
                  setOffset(
                    (prev) => (prev - 1 + memorials.length) % memorials.length
                  )
                }
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs text-stone-700 hover:bg-stone-50"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next memorials"
                onClick={() => setOffset((prev) => (prev + 1) % memorials.length)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs text-stone-700 hover:bg-stone-50"
              >
                ›
              </button>
            </>
          )}
          <Link
            href="/memorials"
            className="rounded-lg border border-maroon-300 bg-white px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
          >
            View all Kalvettu pages →
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {shown.map((m) => (
          <Link
            key={m.memorialId}
            href={`/memorial/${m.slug}`}
            className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3 transition-shadow hover:border-maroon-300 hover:shadow-md"
          >
            {m.profilePhotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.profilePhotoUrl}
                alt={m.fullName}
                className="h-14 w-14 shrink-0 rounded-full border border-gold-300 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-gold-300 bg-maroon-50 font-serif text-lg text-maroon-800">
                {m.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-serif text-sm font-semibold text-maroon-900">
                {m.fullName}
              </p>
              {m.tamilName && (
                <p className="truncate text-xs text-stone-600">{m.tamilName}</p>
              )}
              <p className="mt-0.5 truncate text-[11px] text-stone-500">
                {formatLifeDates(m.dateOfBirth, m.dateOfPassing)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
