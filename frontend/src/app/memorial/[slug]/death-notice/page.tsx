"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { OtherKalvettuStrip } from "@/components/OtherKalvettuStrip";
import { SiteFooter, SiteHeader } from "@/components/home/HomeChrome";
import { formatLifeDates } from "@/lib/utils";
import type { MediaItem, Memorial } from "@/lib/types";

export default function DeathNoticePage() {
  const { slug } = useParams<{ slug: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [noticeFiles, setNoticeFiles] = useState<{ url: string; isPdf: boolean }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(async (m) => {
        setMemorial(m);
        const dn = m.bookConfig?.deathNotice;
        const imgIds = [
          ...new Set([
            ...(dn?.imageMediaIds ?? []),
            ...(dn?.imageMediaId ? [dn.imageMediaId] : []),
          ]),
        ];
        if (imgIds.length > 0) {
          const media = await api.media
            .listBook(m.memorialId)
            .catch(() =>
              api.media.listPublic(m.memorialId).catch(() => [] as MediaItem[])
            );
          const resolved = imgIds
            .map((mid) => media.find((x) => x.mediaId === mid))
            .filter((x): x is MediaItem => Boolean(x?.fileUrl))
            .map((x) => ({
              url: x.fileUrl!,
              isPdf:
                x.mediaType === "document" ||
                /\.pdf(\?|$)/i.test(x.fileKey || x.fileUrl || ""),
            }));
          setNoticeFiles(resolved);
        }
      })
      .catch(() => setError("Death notice not found."));
  }, [slug]);

  const notice = memorial?.bookConfig?.deathNotice;
  const headings = [
    notice?.headingTamil?.trim(),
    notice?.headingEnglish?.trim(),
    notice?.headingOther?.trim(),
    notice?.heading?.trim(),
  ].filter((h): h is string => Boolean(h));
  const displayHeading =
    headings.length > 0 ? headings.join(" · ") : "மரண அறிவித்தல் · Death Notice";

  function shareOnWhatsApp() {
    if (!memorial) return;
    const text = [
      notice?.heading?.trim() || "மரண அறிவித்தல் · Death Notice",
      memorial.fullName,
      memorial.tamilName ?? "",
      formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing),
      typeof window !== "undefined" ? window.location.href : "",
    ]
      .filter(Boolean)
      .join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <div className="no-print">
        {memorial ? (
          <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
        ) : (
          <SiteHeader />
        )}
      </div>
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/memorial/${slug}`}
            className="text-sm text-maroon-700 underline"
          >
            ← Back to memorial
          </Link>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={shareOnWhatsApp}
              className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
            >
              Share on WhatsApp
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  void navigator.clipboard?.writeText(window.location.href);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }
              }}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
            >
              {copied ? "Link copied" : "Copy link"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
            >
              Print
            </button>
          </div>
        </div>

        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

        {!memorial && !error ? (
          <p className="mt-8 text-sm text-stone-500">Loading death notice…</p>
        ) : memorial ? (
          <>
            <article className="mt-6 rounded-2xl border-2 border-gold-400/70 bg-white p-6 shadow-md sm:p-10">
              <div className="border-b border-gold-300/60 pb-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-800">
                  {displayHeading}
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
                  <p className="mt-1 text-lg text-stone-700">
                    {memorial.tamilName}
                  </p>
                )}
                <p className="mt-2 text-sm text-stone-600">
                  {formatLifeDates(
                    memorial.dateOfBirth,
                    memorial.dateOfPassing
                  )}
                  {memorial.village ? ` · ${memorial.village}` : ""}
                </p>
                {(notice?.mediaOutlet || notice?.publishedDate) && (
                  <p className="mt-2 text-xs text-stone-500">
                    {[
                      notice.mediaOutlet ? `Published in ${notice.mediaOutlet}` : "",
                      notice.publishedDate ?? "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>

              {noticeFiles.length > 0 && (
                <div className="mt-6 space-y-5">
                  {noticeFiles.map((file, idx) =>
                    file.isPdf ? (
                      <div key={`${file.url}-${idx}`} className="space-y-2">
                        <iframe
                          src={file.url}
                          title={`Death notice PDF ${idx + 1}`}
                          className="h-[46rem] w-full rounded-xl border border-stone-200 bg-white shadow-sm"
                        />
                        <div className="no-print text-center">
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
                          >
                            Open / Download PDF ↗
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div key={`${file.url}-${idx}`} className="flex justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={file.url}
                          alt={`Death notice ${idx + 1}`}
                          className="max-h-[42rem] w-auto rounded-xl border border-stone-200 object-contain shadow-sm"
                        />
                      </div>
                    )
                  )}
                </div>
              )}

              {notice?.body?.trim() ? (
                <div className="mt-6 whitespace-pre-wrap text-sm leading-relaxed text-stone-800 sm:text-base">
                  {notice.body}
                </div>
              ) : noticeFiles.length === 0 ? (
                <p className="mt-6 text-center text-sm text-stone-500">
                  The family has not added the death notice text or media image
                  yet.
                </p>
              ) : null}

              <div className="no-print mt-8 flex flex-wrap justify-center gap-3 border-t border-stone-100 pt-5">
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

            {notice?.showOtherKalvettu !== false && (
              <OtherKalvettuStrip excludeSlug={slug} />
            )}
          </>
        ) : null}
      </div>
      <div className="no-print">
        <SiteFooter />
      </div>
    </div>
  );
}
