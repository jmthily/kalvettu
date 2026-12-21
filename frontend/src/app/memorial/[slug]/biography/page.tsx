"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SiteFooter, SiteHeader } from "@/components/home/HomeChrome";
import { formatLifeDates } from "@/lib/utils";
import type { Memorial } from "@/lib/types";

export default function BiographyPage() {
  const { slug } = useParams<{ slug: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(setMemorial)
      .catch(() => setError("Biography not found."));
  }, [slug]);

  const biography = memorial?.biography?.trim() ?? "";
  const lifeHistory = memorial?.lifeHistory?.trim() ?? "";

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      {memorial ? (
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      ) : (
        <SiteHeader />
      )}

      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href={`/memorial/${slug}`}
          className="text-sm text-maroon-700 underline"
        >
          ← Back to memorial
        </Link>

        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

        {!memorial && !error ? (
          <p className="mt-8 text-sm text-stone-500">Loading biography…</p>
        ) : memorial ? (
          <article className="mt-6 rounded-2xl border-2 border-gold-400/70 bg-white p-6 shadow-md sm:p-10">
            <div className="border-b border-gold-300/60 pb-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-800">
                Biography
              </p>
              {memorial.profilePhotoUrl && (
                <div className="mt-4 flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={memorial.profilePhotoUrl}
                    alt={memorial.fullName}
                    className="h-32 w-32 rounded-full border-4 border-gold-300 object-cover shadow-sm"
                  />
                </div>
              )}
              <h1 className="mt-4 font-serif text-2xl font-bold text-maroon-900 sm:text-3xl">
                {memorial.fullName}
              </h1>
              {memorial.tamilName && (
                <p className="mt-1 text-lg text-stone-700">{memorial.tamilName}</p>
              )}
              <p className="mt-2 text-sm text-stone-600">
                {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
                {memorial.village ? ` · ${memorial.village}` : ""}
              </p>
            </div>

            {biography ? (
              <p className="mt-6 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800 sm:text-base">
                {biography}
              </p>
            ) : (
              <p className="mt-6 text-center text-sm text-stone-500">
                Biography will appear here when the family adds it.
              </p>
            )}

            {lifeHistory && (
              <div className="mt-8 border-t border-stone-100 pt-6">
                <h2 className="font-serif text-xl text-maroon-800">Life History</h2>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800 sm:text-base">
                  {lifeHistory}
                </p>
              </div>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-3 border-t border-stone-100 pt-5">
              <Link
                href={`/memorial/${slug}`}
                className="rounded-lg bg-maroon-700 px-4 py-2 text-xs font-medium text-white hover:bg-maroon-800"
              >
                Visit Full Memorial Page
              </Link>
              <Link
                href={`/memorial/${slug}?view=book`}
                className="rounded-lg border border-gold-400 bg-cream-50 px-4 py-2 text-xs font-medium text-maroon-900 hover:bg-gold-50"
              >
                Read Kalvettu Book
              </Link>
            </div>
          </article>
        ) : null}
      </div>

      <SiteFooter />
    </div>
  );
}
