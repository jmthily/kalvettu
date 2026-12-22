"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { BiographyBody } from "@/components/BiographyBody";
import { RichTextEditor } from "@/components/RichTextEditor";
import { uploadBiographyImage } from "@/lib/biography-upload";
import {
  combinedBiographyHtml,
  MAX_BIOGRAPHY_IMAGES,
} from "@/lib/tribute-html";
import type { Memorial } from "@/lib/types";

export default function MemorialBiographyAdminPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [biographyHtml, setBiographyHtml] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api.memorials
      .get(id)
      .then((m) => {
        setMemorial(m);
        setBiographyHtml(combinedBiographyHtml(m.biography, m.lifeHistory));
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load biography")
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const biography = combinedBiographyHtml(
    memorial?.biography,
    memorial?.lifeHistory
  );
  const hasBiography = Boolean(biography.trim());

  async function handleSave() {
    if (!memorial) return;
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const updated = await api.memorials.update(memorial.memorialId, {
        biography: biographyHtml,
        lifeHistory: "",
      });
      setMemorial(updated);
      setBiographyHtml(
        combinedBiographyHtml(updated.biography, updated.lifeHistory)
      );
      setEditing(false);
      setSaveMessage("Biography saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save biography");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8">
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>
      <MemorialAdminTabs
        memorialId={id}
        active="biography"
        plan={memorial?.plan}
      />
      <SectionTitle
        title={memorial ? `Biography — ${memorial.fullName}` : "Biography"}
        subtitle="Write the life story with fonts, colour, images, and Tamil typing."
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {saveMessage && (
        <p className="mt-4 text-sm text-emerald-800">{saveMessage}</p>
      )}

      {!memorial && !error ? (
        <p className="mt-6 text-sm text-stone-500">Loading biography…</p>
      ) : memorial ? (
        <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/memorial/${memorial.slug}/biography`}
              target="_blank"
              className="text-sm text-maroon-700 underline"
            >
              View public biography ↗
            </Link>
            {!editing && (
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

          {editing ? (
            <form
              className="mt-5 space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSave();
              }}
            >
              <p className="text-sm text-stone-600">
                Write the biography the same way as a tribute: select text to
                change font, size, or colour, upload images, and type in Tamil.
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
                    setBiographyHtml(
                      combinedBiographyHtml(
                        memorial.biography,
                        memorial.lifeHistory
                      )
                    );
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
            <div className="mt-5">
              <BiographyBody content={biography} />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
