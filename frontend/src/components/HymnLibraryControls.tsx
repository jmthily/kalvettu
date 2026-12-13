"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  HYMN_LIBRARY_CATEGORY_OPTIONS,
  type HymnLibraryCategory,
  type HymnLibraryItem,
} from "@/lib/hymn-library";

function categoryLabel(cat: HymnLibraryCategory): string {
  return (
    HYMN_LIBRARY_CATEGORY_OPTIONS.find((o) => o.value === cat)?.label ?? cat
  );
}

/**
 * Choose approved hymn(s) from the shared pool, or request a new / corrected
 * entry (curator maithily.jenosan@gmail.com approves non-curator proposals).
 *
 * For பஞ்சபுராணம், pass allowMultiple + several categories so families can
 * pick multiple தேவாரம் (and related) texts into one section.
 */
export function HymnLibraryControls({
  category,
  categories,
  allowMultiple = false,
  currentText,
  currentTitle,
  memorialId,
  memorialName,
  onApplyText,
}: {
  /** Primary category (also default when proposing to the pool). */
  category: HymnLibraryCategory;
  /** Extra categories to list (e.g. thevaram + thiruvasagam for panchapuranam). */
  categories?: HymnLibraryCategory[];
  /** Let the family tick several pool hymns and append/replace together. */
  allowMultiple?: boolean;
  currentText: string;
  currentTitle?: string;
  memorialId?: string;
  memorialName?: string;
  onApplyText: (text: string, meta?: { title?: string; hymnId?: string }) => void;
}) {
  const loadCategories = useMemo(() => {
    const set = new Set<HymnLibraryCategory>([category, ...(categories ?? [])]);
    return Array.from(set);
  }, [category, categories]);

  const [items, setItems] = useState<HymnLibraryItem[]>([]);
  const [isCurator, setIsCurator] = useState(false);
  const [curatorEmail, setCuratorEmail] = useState(
    "maithily.jenosan@gmail.com"
  );
  const [selectedId, setSelectedId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
      const results = await Promise.all(
        loadCategories.map((cat) => api.hymnLibrary.list(cat))
      );
      const byId = new Map<string, HymnLibraryItem>();
      for (const res of results) {
        for (const item of res.items) byId.set(item.hymnId, item);
      }
      const merged = Array.from(byId.values()).sort((a, b) => {
        const ca = a.category.localeCompare(b.category);
        if (ca !== 0) return ca;
        return (a.tamilTitle || a.title).localeCompare(
          b.tamilTitle || b.title,
          "ta"
        );
      });
      setItems(merged);
      const meta = results[0];
      if (meta) {
        setIsCurator(meta.isCurator);
        setCuratorEmail(meta.curatorEmail);
      }
    } catch {
      setItems([]);
    }
  }, [loadCategories]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    setProposeCategory(category);
  }, [category]);

  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => items.find((i) => i.hymnId === id))
        .filter((i): i is HymnLibraryItem => Boolean(i)),
    [selectedIds, items]
  );

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function combineTexts(list: HymnLibraryItem[]): string {
    return list
      .map((item) => {
        const heading = (item.tamilTitle || item.title).trim();
        const body = item.text.trim();
        if (!heading) return body;
        if (body.startsWith(heading)) return body;
        return `${heading}\n\n${body}`;
      })
      .filter(Boolean)
      .join("\n\n————————\n\n");
  }

  function applySelected() {
    const item = items.find((i) => i.hymnId === selectedId);
    if (!item) return;
    onApplyText(item.text, {
      title: item.tamilTitle || item.title,
      hymnId: item.hymnId,
    });
    setMsg(`Applied “${item.title}” from the shared pool`);
    setErr(null);
  }

  function applyMultiple(mode: "replace" | "append") {
    if (selectedItems.length === 0) {
      setErr("Tick one or more hymns in the pool");
      return;
    }
    const block = combineTexts(selectedItems);
    if (mode === "replace") {
      onApplyText(block);
      setMsg(
        `Replaced section with ${selectedItems.length} hymn${
          selectedItems.length === 1 ? "" : "s"
        } from the pool`
      );
    } else {
      const next = currentText.trim()
        ? `${currentText.trim()}\n\n————————\n\n${block}`
        : block;
      onApplyText(next);
      setMsg(
        `Added ${selectedItems.length} hymn${
          selectedItems.length === 1 ? "" : "s"
        } to this section`
      );
    }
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

  const grouped = useMemo(() => {
    const map = new Map<HymnLibraryCategory, HymnLibraryItem[]>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return map;
  }, [items]);

  return (
    <div className="space-y-2 rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium text-maroon-900">Shared hymn pool</p>
          <p className="mt-0.5 text-[11px] text-stone-600">
            {allowMultiple
              ? "Pick several தேவாரம் / related hymns for this page — append or replace the section text."
              : "Choose தேவாரம் / thothiram text used across memorials."}{" "}
            New entries and corrections are reviewed by {curatorEmail}.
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

      {allowMultiple ? (
        <div className="space-y-2">
          {items.length === 0 ? (
            <p className="text-[11px] text-stone-500">
              No approved hymns in this pool yet. Add one with “Add / update in
              pool” (e.g. each தேவாரம் as its own entry).
            </p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border border-stone-200 bg-white p-2">
              {loadCategories.map((cat) => {
                const list = grouped.get(cat) ?? [];
                if (list.length === 0) return null;
                return (
                  <div key={cat}>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                      {categoryLabel(cat)}
                    </p>
                    <ul className="space-y-1">
                      {list.map((item) => {
                        const checked = selectedIds.includes(item.hymnId);
                        return (
                          <li key={item.hymnId}>
                            <label className="flex cursor-pointer items-start gap-2 rounded px-1 py-0.5 hover:bg-cream-50">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleId(item.hymnId)}
                                className="mt-0.5 accent-maroon-700"
                              />
                              <span className="min-w-0">
                                <span
                                  className="block font-medium text-stone-800"
                                  lang="ta"
                                >
                                  {item.tamilTitle || item.title}
                                </span>
                                <span className="line-clamp-2 text-[10px] text-stone-500">
                                  {item.text.slice(0, 120)}
                                  {item.text.length > 120 ? "…" : ""}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => applyMultiple("append")}
              className="rounded bg-maroon-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
            >
              Add selected to section
              {selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => applyMultiple("replace")}
              className="rounded border border-maroon-300 bg-white px-3 py-1.5 text-[11px] font-medium text-maroon-800 hover:bg-maroon-50 disabled:opacity-40"
            >
              Replace section with selected
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="rounded border border-stone-300 px-2.5 py-1.5 text-[11px] text-stone-600 hover:bg-stone-50"
              >
                Clear ticks
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[12rem] flex-1">
            <span className="text-[10px] text-stone-500">Choose from pool</span>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-0.5 w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="">— Select approved text —</option>
              {loadCategories.map((cat) => {
                const list = grouped.get(cat) ?? [];
                if (list.length === 0) return null;
                return (
                  <optgroup key={cat} label={categoryLabel(cat)}>
                    {list.map((item) => (
                      <option key={item.hymnId} value={item.hymnId}>
                        {item.tamilTitle || item.title}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </label>
          <button
            type="button"
            disabled={!selectedId}
            onClick={() => applySelected()}
            className="rounded bg-maroon-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
          >
            Use in this section
          </button>
        </div>
      )}

      {showPropose && (
        <div className="space-y-2 rounded-md border border-stone-200 bg-white p-2.5">
          <p className="text-[11px] text-stone-600">
            Saves the <strong>current editor text</strong> into the shared pool
            {isCurator
              ? " (you are the curator — it publishes immediately)."
              : `. ${curatorEmail} will get an email to approve.`}{" "}
            For பஞ்சபுராணம், prefer saving each தேவாரம் as its own pool entry
            (category தேவாரம்) so others can mix and match.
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
