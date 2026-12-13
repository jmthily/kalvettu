"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  HYMN_LIBRARY_CATEGORY_OPTIONS,
  type HymnLibraryCategory,
  type HymnLibraryItem,
} from "@/lib/hymn-library";

/**
 * Choose an approved hymn from the shared pool, or request a new / corrected
 * entry (curator maithily.jenosan@gmail.com approves non-curator proposals).
 */
export function HymnLibraryControls({
  category,
  currentText,
  currentTitle,
  memorialId,
  memorialName,
  onApplyText,
}: {
  category: HymnLibraryCategory;
  currentText: string;
  currentTitle?: string;
  memorialId?: string;
  memorialName?: string;
  onApplyText: (text: string, meta?: { title?: string; hymnId?: string }) => void;
}) {
  const [items, setItems] = useState<HymnLibraryItem[]>([]);
  const [isCurator, setIsCurator] = useState(false);
  const [curatorEmail, setCuratorEmail] = useState(
    "maithily.jenosan@gmail.com"
  );
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showPropose, setShowPropose] = useState(false);
  const [proposeTitle, setProposeTitle] = useState(currentTitle ?? "");
  const [proposeNote, setProposeNote] = useState("");
  const [proposeCategory, setProposeCategory] =
    useState<HymnLibraryCategory>(category);
  const [targetId, setTargetId] = useState<string>("");

  const reload = useCallback(async () => {
    try {
      const res = await api.hymnLibrary.list(category);
      setItems(res.items);
      setIsCurator(res.isCurator);
      setCuratorEmail(res.curatorEmail);
    } catch {
      setItems([]);
    }
  }, [category]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    setProposeCategory(category);
  }, [category]);

  async function applySelected() {
    const item = items.find((i) => i.hymnId === selectedId);
    if (!item) return;
    onApplyText(item.text, {
      title: item.tamilTitle || item.title,
      hymnId: item.hymnId,
    });
    setMsg(`Applied “${item.title}” from the shared pool`);
    setErr(null);
  }

  async function submitPropose() {
    const text = currentText.trim();
    if (!text) {
      setErr("Write or paste the hymn text in the editor first");
      return;
    }
    const title = proposeTitle.trim();
    if (!title) {
      setErr("Enter a title for the shared pool");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await api.hymnLibrary.propose({
        category: proposeCategory,
        title,
        tamilTitle: title,
        text,
        targetHymnId: targetId || undefined,
        memorialId,
        memorialName,
        note: proposeNote.trim() || undefined,
      });
      if (res.appliedImmediately) {
        setMsg(
          isCurator
            ? "Saved to the shared pool (published immediately)."
            : "Saved to the shared pool."
        );
      } else {
        setMsg(
          `Request sent to ${curatorEmail} for approval. You can keep using this text on this memorial meanwhile.`
        );
      }
      setShowPropose(false);
      setProposeNote("");
      setTargetId("");
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not submit to pool");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium text-maroon-900">Shared hymn pool</p>
          <p className="mt-0.5 text-[11px] text-stone-600">
            Choose தேவாரம் / thothiram text used across memorials. New entries
            and corrections are reviewed by {curatorEmail}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setProposeTitle(currentTitle ?? "");
            setShowPropose((v) => !v);
            setErr(null);
            setMsg(null);
          }}
          className="rounded border border-maroon-300 bg-white px-2.5 py-1 text-[11px] font-medium text-maroon-800 hover:bg-maroon-50"
        >
          {showPropose ? "Cancel" : "Add / update in pool"}
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1">
          <span className="text-[10px] text-stone-500">Choose from pool</span>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-0.5 w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">— Select approved text —</option>
            {items.map((item) => (
              <option key={item.hymnId} value={item.hymnId}>
                {item.tamilTitle || item.title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!selectedId}
          onClick={() => void applySelected()}
          className="rounded bg-maroon-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
        >
          Use in this section
        </button>
      </div>

      {showPropose && (
        <div className="space-y-2 rounded-md border border-stone-200 bg-white p-2.5">
          <p className="text-[11px] text-stone-600">
            Saves the <strong>current editor text</strong> into the shared pool
            {isCurator
              ? " (you are the curator — it publishes immediately)."
              : `. ${curatorEmail} will get an email to approve.`}
          </p>
          <label className="block">
            <span className="text-[10px] text-stone-500">Pool category</span>
            <select
              value={proposeCategory}
              onChange={(e) =>
                setProposeCategory(e.target.value as HymnLibraryCategory)
              }
              className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1.5"
            >
              {HYMN_LIBRARY_CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] text-stone-500">Title</span>
            <input
              value={proposeTitle}
              onChange={(e) => setProposeTitle(e.target.value)}
              className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1.5"
              placeholder="e.g. தேவாரம் — தோடுடைய செவியன்"
            />
          </label>
          <label className="block">
            <span className="text-[10px] text-stone-500">
              Correction to existing? (optional)
            </span>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1.5"
            >
              <option value="">New entry (not a correction)</option>
              {items.map((item) => (
                <option key={item.hymnId} value={item.hymnId}>
                  Correct: {item.tamilTitle || item.title}
                </option>
              ))}
            </select>
          </label>
          {!isCurator && targetId && (
            <p className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-950">
              Corrections to existing pool text can only be published by{" "}
              {curatorEmail}. Your request will wait for their approval.
            </p>
          )}
          <label className="block">
            <span className="text-[10px] text-stone-500">Note to curator</span>
            <input
              value={proposeNote}
              onChange={(e) => setProposeNote(e.target.value)}
              className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1.5"
              placeholder="Optional context"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void submitPropose()}
            className="rounded bg-maroon-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
          >
            {busy
              ? "Submitting…"
              : targetId
                ? isCurator
                  ? "Publish correction"
                  : "Request correction approval"
                : isCurator
                  ? "Publish to pool"
                  : "Request add to pool"}
          </button>
        </div>
      )}

      {msg && (
        <p className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] text-emerald-900">
          {msg}
        </p>
      )}
      {err && (
        <p className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] text-red-800">
          {err}
        </p>
      )}
    </div>
  );
}
