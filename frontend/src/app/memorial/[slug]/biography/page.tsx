"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import { uploadBiographyImage } from "@/lib/biography-upload";
import { BiographyBody } from "@/components/BiographyBody";
import { RichTextEditor } from "@/components/RichTextEditor";
import { SiteFooter, SiteHeader } from "@/components/home/HomeChrome";
import { MAX_BIOGRAPHY_IMAGES } from "@/lib/tribute-html";
import { formatLifeDates } from "@/lib/utils";
import type { Memorial } from "@/lib/types";

export default function BiographyPage() {
  const { slug } = useParams<{ slug: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [biographyHtml, setBiographyHtml] = useState("");
  const [lifeHistoryHtml, setLifeHistoryHtml] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(async (m) => {
        setMemorial(m);
        setBiographyHtml(m.biography ?? "");
        setLifeHistoryHtml(m.lifeHistory ?? "");
        if (!isAuthenticated()) return;
        try {
          await api.memorials.get(m.memorialId);
          setCanEdit(true);
        } catch {
          setCanEdit(false);
        }
      })
      .catch(() => setError("Biography not found."));
  }, [slug]);

  const biography = memorial?.biography?.trim() ?? "";
  const lifeHistory = memorial?.lifeHistory?.trim() ?? "";
  const hasBiography = Boolean(biography || lifeHistory);

  async function handleSave() {
    if (!memorial) return;
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const updated = await api.memorials.update(memorial.memorialId, {
        biography: biographyHtml,
        lifeHistory: lifeHistoryHtml,
      });
      setMemorial(updated);
      setBiographyHtml(updated.biography ?? "");
      setLifeHistoryHtml(updated.lifeHistory ?? "");
      setEditing(false);
      setSaveMessage("Biography saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save biography");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      {memorial ? (
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      ) : (
        <SiteHeader />
      )}

      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/memorial/${slug}`}
            className="text-sm text-maroon-700 underline"
          >
            ← Back to memorial
          </Link>
          {canEdit && !editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setSaveMessage(null);
                setError(null);
              }}
              className="rounded-lg bg-maroon-700 px-4 py-2 text-sm font-medium text-white hover:bg-maroon-800"
            >
              {hasBiography ? "Edit biography" : "+ Add biography"}
            </button>
          )}
        </div>

        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
        {saveMessage && (
          <p className="mt-4 text-sm text-emerald-800">{saveMessage}</p>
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

            {editing ? (
              <form
                className="mt-6 space-y-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSave();
                }}
              >
                <p className="text-sm text-stone-600">
                  Write the biography the same way as a tribute: select text to
                  change font, size, or colour, upload images, and type in Tamil.
                  These formatting tools are shared with tribute and other
                  memorial edits.
                </p>
                <RichTextEditor
                  key={`bio-${memorial.updatedAt}-${editing}`}
                  memorialId={memorial.memorialId}
                  label="Biography"
                  placeholder="Write the biography. Use fonts, colour, images, and Tamil typing."
                  initialHtml={biographyHtml}
                  onChange={setBiographyHtml}
                  allowAv={false}
                  maxImages={MAX_BIOGRAPHY_IMAGES}
                  uploadImage={(file) =>
                    uploadBiographyImage(memorial.memorialId, file)
                  }
                />
                <RichTextEditor
                  key={`life-${memorial.updatedAt}-${editing}`}
                  memorialId={memorial.memorialId}
                  label="Life history"
                  placeholder="Add a longer life history if you wish."
                  initialHtml={lifeHistoryHtml}
                  onChange={setLifeHistoryHtml}
                  allowAv={false}
                  maxImages={MAX_BIOGRAPHY_IMAGES}
                  uploadImage={(file) =>
                    uploadBiographyImage(memorial.memorialId, file)
                  }
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
                  >
                    {saving
                      ? "Saving…"
                      : hasBiography
                        ? "Save changes"
                        : "Add biography"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBiographyHtml(memorial.biography ?? "");
                      setLifeHistoryHtml(memorial.lifeHistory ?? "");
                      setEditing(false);
                      setError(null);
                    }}
                    className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 sm:w-auto sm:py-2"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="mt-6">
                  <BiographyBody
                    content={biography}
                    emptyLabel={
                      lifeHistory
                        ? ""
                        : "Biography will appear here when the family adds it."
                    }
                  />
                </div>
                {lifeHistory && (
                  <div className="mt-8 border-t border-stone-100 pt-6">
                    <h2 className="font-serif text-xl text-maroon-800">
                      Life History
                    </h2>
                    <div className="mt-3">
                      <BiographyBody content={lifeHistory} emptyLabel="" />
                    </div>
                  </div>
                )}
              </>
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
