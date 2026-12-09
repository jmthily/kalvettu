"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { orderBookTributes } from "@/lib/book-tributes";
import { formatDate } from "@/lib/utils";
import type { Memorial, Tribute } from "@/lib/types";

type TributeMode = "all" | "selected";

function sortApproved(tributes: Tribute[]): Tribute[] {
  return orderBookTributes(tributes, "all", null);
}

export default function MemorialPrintPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [approved, setApproved] = useState<Tribute[]>([]);
  const [mode, setMode] = useState<TributeMode>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(() => {
    Promise.all([api.memorials.get(id), api.tributes.list(id)])
      .then(([m, tributes]) => {
        const sorted = sortApproved(tributes.filter((t) => t.approved));
        setMemorial(m);
        setApproved(sorted);
        const nextMode: TributeMode =
          m.bookTributeMode === "selected" ? "selected" : "all";
        setMode(nextMode);
        const savedIds = m.bookTributeIds ?? [];
        if (savedIds.length > 0) {
          const known = new Set(sorted.map((t) => t.tributeId));
          setSelectedIds(savedIds.filter((tid) => known.has(tid)));
        } else {
          setSelectedIds(sorted.map((t) => t.tributeId));
        }
        setDirty(false);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load print settings")
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const previewTributes = useMemo(
    () => orderBookTributes(approved, mode, selectedIds),
    [approved, mode, selectedIds]
  );

  function toggleTribute(tributeId: string) {
    setDirty(true);
    setMessage(null);
    setSelectedIds((prev) => {
      if (prev.includes(tributeId)) {
        return prev.filter((x) => x !== tributeId);
      }
      return [...prev, tributeId];
    });
  }

  function moveSelected(index: number, direction: -1 | 1) {
    setDirty(true);
    setMessage(null);
    setSelectedIds((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function selectAll() {
    setDirty(true);
    setMessage(null);
    setSelectedIds(approved.map((t) => t.tributeId));
  }

  function clearAll() {
    setDirty(true);
    setMessage(null);
    setSelectedIds([]);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        bookTributeMode: mode,
        bookTributeIds: selectedIds,
      };
      const updated = await api.memorials.update(id, payload);
      setMemorial(updated);
      if (
        mode === "selected" &&
        (updated.bookTributeMode !== "selected" ||
          JSON.stringify(updated.bookTributeIds ?? []) !==
            JSON.stringify(selectedIds))
      ) {
        setError(
          "Print tribute settings did not save on the server. Redeploy the Kalvettu API (App Runner) so bookTributeMode / bookTributeIds are accepted, then save again."
        );
        setSaving(false);
        return;
      }
      setDirty(false);
      setMessage(
        "Kalvettu print design saved. Open the book view to preview or print."
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save print design");
    } finally {
      setSaving(false);
    }
  }

  if (!memorial && !error) {
    return <p className="p-6 text-stone-500">Loading…</p>;
  }

  const selectedOrdered = selectedIds
    .map((tid) => approved.find((t) => t.tributeId === tid))
    .filter((t): t is Tribute => Boolean(t));

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <MemorialAdminTabs memorialId={id} active="print" />

      <SectionTitle
        title="Print Kalvettu"
        subtitle="Design the printable remembrance book — choose tributes and order, then open the online book (same pages as print)."
      />

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {memorial && (
        <div className="mb-6 rounded-xl border border-stone-200 bg-white p-4">
          <p className="font-serif text-lg text-maroon-800">{memorial.fullName}</p>
          {memorial.tamilName && (
            <p className="text-sm text-stone-600">{memorial.tamilName}</p>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Link
              href={`/memorial/${memorial.slug}?view=book`}
              className="inline-flex justify-center rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800"
            >
              Open online book
            </Link>
            <Link
              href={`/memorial/${memorial.slug}?view=book&print=1`}
              className="inline-flex justify-center rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50"
            >
              Open book &amp; print options
            </Link>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            The online book turns pages like a physical Kalvettu. Use Print /
            Save as PDF from the book toolbar to export.
          </p>
        </div>
      )}

      <section className="mb-6 space-y-3 rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="font-medium text-stone-800">Tributes in this Kalvettu</h2>
        <p className="text-sm text-stone-500">
          Each included tribute becomes its own page in the book, in the order
          below — matching a printed Ninaivu Malar.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
            <input
              type="radio"
              name="tribute-mode"
              checked={mode === "all"}
              onChange={() => {
                setMode("all");
                setDirty(true);
                setMessage(null);
              }}
            />
            All approved tributes ({approved.length})
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
            <input
              type="radio"
              name="tribute-mode"
              checked={mode === "selected"}
              onChange={() => {
                setMode("selected");
                setDirty(true);
                setMessage(null);
              }}
            />
            Selected only ({previewTributes.length})
          </label>
        </div>

        {mode === "selected" && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
              >
                Clear
              </button>
            </div>

            <ul className="space-y-2">
              {approved.length === 0 && (
                <li className="text-sm text-stone-500">
                  No approved tributes yet. Approve tributes first, then return
                  here.
                </li>
              )}
              {approved.map((t) => {
                const checked = selectedIds.includes(t.tributeId);
                return (
                  <li
                    key={t.tributeId}
                    className="flex items-start gap-3 rounded-lg border border-stone-200 px-3 py-2"
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={checked}
                      onChange={() => toggleTribute(t.tributeId)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-stone-800">
                        {t.name || "Anonymous"}
                        {t.relationship ? (
                          <span className="font-normal text-stone-500">
                            {" "}
                            · {t.relationship}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-stone-400">
                        {formatDate(t.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            {selectedOrdered.length > 0 && (
              <div className="mt-4 border-t border-stone-100 pt-4">
                <h3 className="mb-2 text-sm font-medium text-stone-800">
                  Page order
                </h3>
                <ol className="space-y-2">
                  {selectedOrdered.map((t, index) => (
                    <li
                      key={t.tributeId}
                      className="flex items-center gap-2 rounded-lg border border-maroon-100 bg-maroon-50/40 px-3 py-2"
                    >
                      <span className="w-6 shrink-0 text-xs text-stone-400">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm text-stone-800">
                        {t.name || "Anonymous"}
                      </span>
                      <button
                        type="button"
                        aria-label="Move up"
                        disabled={index === 0}
                        onClick={() => moveSelected(index, -1)}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label="Move down"
                        disabled={index === selectedOrdered.length - 1}
                        onClick={() => moveSelected(index, 1)}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                      >
                        ↓
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </>
        )}

        {mode === "all" && (
          <p className="text-sm text-stone-500">
            Using the Tributes tab order for all {approved.length} approved
            memories. Switch to “Selected only” to pick a subset or a custom
            print order.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !dirty}
          className="rounded-lg bg-maroon-700 px-5 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save Kalvettu design"}
        </button>
        {dirty && (
          <span className="text-xs text-amber-700">Unsaved changes</span>
        )}
      </div>
    </div>
  );
}
