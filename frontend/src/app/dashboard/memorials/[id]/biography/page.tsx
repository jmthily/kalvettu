"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { BiographyEditorPanel } from "@/components/BiographyEditorPanel";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBiographyEditor } from "@/hooks/useBiographyEditor";
import { combinedBiographyHtml } from "@/lib/tribute-html";
import type { Memorial } from "@/lib/types";

export default function MemorialBiographyAdminPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const editor = useBiographyEditor(memorial, setMemorial);
  const { setBiographyHtml, setError } = editor;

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
  }, [id, setBiographyHtml, setError]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <DashboardShell>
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

      {editor.error && (
        <p className="mt-4 text-sm text-red-600">{editor.error}</p>
      )}
      {editor.saveMessage && (
        <p className="mt-4 text-sm text-emerald-800">{editor.saveMessage}</p>
      )}

      {!memorial && !editor.error ? (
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
            {!editor.editing && (
              <button
                type="button"
                onClick={editor.startEdit}
                className="rounded-lg bg-maroon-700 px-4 py-2 text-sm font-medium text-white hover:bg-maroon-800"
              >
                {editor.hasBiography ? "Edit biography" : "+ Add biography"}
              </button>
            )}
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
            helpText="Write the biography the same way as a tribute: select text to change font, size, or colour, upload images, and type in Tamil."
            onSave={() => void editor.handleSave()}
            onCancel={editor.cancelEdit}
          />
        </div>
      ) : null}
    </DashboardShell>
  );
}
