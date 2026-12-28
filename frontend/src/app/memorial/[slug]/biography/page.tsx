"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import { BiographyEditorPanel } from "@/components/BiographyEditorPanel";
import { SiteFooter, SiteHeader } from "@/components/home/HomeChrome";
import { useBiographyEditor } from "@/hooks/useBiographyEditor";
import { combinedBiographyHtml } from "@/lib/tribute-html";
import { formatLifeDates } from "@/lib/utils";
import type { Memorial } from "@/lib/types";

export default function BiographyPage() {
  const { slug } = useParams<{ slug: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const editor = useBiographyEditor(memorial, setMemorial);
  const { setBiographyHtml } = editor;

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(async (m) => {
        setMemorial(m);
        setBiographyHtml(combinedBiographyHtml(m.biography, m.lifeHistory));
        if (!isAuthenticated()) return;
        try {
          await api.memorials.get(m.memorialId);
          setCanEdit(true);
        } catch {
          setCanEdit(false);
        }
      })
      .catch(() => setLoadError("Biography not found."));
  }, [slug, setBiographyHtml]);

  const error = editor.error ?? loadError;

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      {memorial ? (
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      ) : (
        <SiteHeader />
      )}

      <div className="w-full flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/memorial/${slug}`}
            className="text-sm text-maroon-700 underline"
          >
            ← Back to memorial
          </Link>
          {canEdit && !editor.editing && (
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/dashboard/memorials/${memorial?.memorialId}/biography`}
                className="rounded-lg border border-maroon-300 bg-white px-4 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-50"
              >
                Open in dashboard
              </Link>
              <button
                type="button"
                onClick={editor.startEdit}
                className="rounded-lg bg-maroon-700 px-4 py-2 text-sm font-medium text-white hover:bg-maroon-800"
              >
                {editor.hasBiography ? "Edit biography" : "+ Add biography"}
              </button>
            </div>
          )}
        </div>

        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
        {editor.saveMessage && (
          <p className="mt-4 text-sm text-emerald-800">{editor.saveMessage}</p>
        )}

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

            <BiographyEditorPanel
              memorialId={memorial.memorialId}
              editorKey={`bio-${memorial.updatedAt}-${editor.editing}`}
              biography={editor.biography}
              biographyHtml={editor.biographyHtml}
              setBiographyHtml={editor.setBiographyHtml}
              editing={editor.editing}
              saving={editor.saving}
              hasBiography={editor.hasBiography}
              helpText="Write the biography the same way as a tribute: select text to change font, size, or colour, upload images, and type in Tamil. These formatting tools are shared with tribute and other memorial edits."
              onSave={() => void editor.handleSave()}
              onCancel={editor.cancelEdit}
            />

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
