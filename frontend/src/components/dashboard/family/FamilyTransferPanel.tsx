"use client";

import { useEffect, useState, type RefObject } from "react";
import { api } from "@/lib/api";
import type { FamilyImportPreview, FamilyImportSource } from "@/lib/types";
import { SearchableSelect } from "@/components/SearchableSelect";

export type FamilyTransferPanelProps = {
  memorialId: string;
  peopleCount: number;
  transferBusy: boolean;
  handleExportTree: () => void;
  importInputRef: RefObject<HTMLInputElement | null>;
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleImportedFromMemorial: (message: string) => Promise<void> | void;
  transferMessage: string | null;
};

export function FamilyTransferPanel({
  memorialId,
  peopleCount,
  transferBusy,
  handleExportTree,
  importInputRef,
  handleImportFile,
  handleImportedFromMemorial,
  transferMessage,
}: FamilyTransferPanelProps) {
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<FamilyImportSource[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [preview, setPreview] = useState<FamilyImportPreview | null>(null);
  const [anchorTempId, setAnchorTempId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.people
      .importSources(memorialId, query)
      .then((rows) => {
        if (!cancelled) setSources(rows);
      })
      .catch(() => {
        if (!cancelled) setSources([]);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialId, query]);

  async function loadPreview(nextSourceId: string, nextAnchor?: string) {
    if (!nextSourceId) {
      setPreview(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await api.people.previewImportFromMemorial(
        memorialId,
        nextSourceId,
        nextAnchor
      );
      setPreview(next);
      setAnchorTempId(next.anchorTempId ?? next.suggestedAnchorTempId ?? "");
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Could not read that family tree");
    } finally {
      setBusy(false);
    }
  }

  async function importFromSelected() {
    if (!sourceId || !anchorTempId) {
      setError("Choose the other memorial and who this person is on that tree.");
      return;
    }
    let mode: "merge" | "replace" = "merge";
    if (peopleCount > 0) {
      mode = window.confirm(
        `This memorial already has ${peopleCount} people.\n\nOK = replace the current tree\nCancel = merge (keep existing and add imported)`
      )
        ? "replace"
        : "merge";
    }
    setBusy(true);
    setError(null);
    try {
      const result = await api.people.importFromMemorial(memorialId, sourceId, {
        anchorTempId,
        mode,
      });
      await handleImportedFromMemorial(
        `Imported ${result.imported} people (${result.mode}) from “${preview?.source.fullName ?? "another memorial"}”. Relationships were rewritten for this memorial.`
      );
      setPreview(null);
      setSourceId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import family tree");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h3 className="font-serif text-base text-maroon-800">
        Import family from another Kalvettu
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        Copy family details from another digital memorial. The same people keep
        their names, but relationships are rewritten for this memorial — a child
        on a parent’s page becomes a sibling here.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="block text-sm text-stone-700">
          Find a memorial
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or Tamil name"
            className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm text-stone-700">
          Source memorial
          <select
            value={sourceId}
            onChange={(e) => {
              const next = e.target.value;
              setSourceId(next);
              void loadPreview(next);
            }}
            className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
          >
            <option value="">Choose a memorial</option>
            {sources.map((source) => (
              <option key={source.memorialId} value={source.memorialId}>
                {source.fullName}
                {source.tamilName ? ` · ${source.tamilName}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {preview && (
        <div className="mt-3 space-y-3 rounded-lg border border-stone-100 bg-stone-50 p-3">
          <div className="block text-sm text-stone-700">
            <label htmlFor="import-anchor-person" className="block">
              Who is {preview.target.fullName} on that tree?
            </label>
            <div className="mt-1">
              <SearchableSelect
                id="import-anchor-person"
                value={anchorTempId}
                onChange={(next) => {
                  setAnchorTempId(next);
                  void loadPreview(sourceId, next);
                }}
                searchPlaceholder="Search people on that tree…"
                emptyOption={{ value: "", label: "Choose the matching person" }}
                selectClassName="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
                options={preview.anchorChoices.map((choice) => ({
                  value: choice.tempId,
                  label: `${choice.fullName} · ${choice.relationshipLabel}`,
                }))}
              />
            </div>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-stone-400">
              Relationships on this memorial
            </p>
            <ul className="mt-2 max-h-48 space-y-1 overflow-auto text-sm text-stone-700">
              {preview.people.map((person) => (
                <li key={person.tempId}>
                  {person.fullName} · {person.relationshipLabel}
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            disabled={busy || transferBusy || !anchorTempId}
            onClick={() => void importFromSelected()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy ? "Importing…" : "Import remapped family"}
          </button>
        </div>
      )}

      <div className="mt-4 border-t border-stone-100 pt-4">
        <h4 className="text-sm font-medium text-maroon-800">
          Export / import family tree file
        </h4>
        <p className="mt-1 text-sm text-stone-600">
          Download this tree as a JSON file, then import it on another memorial.
          Photos are not copied.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={transferBusy || busy}
            onClick={() => void handleExportTree()}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            {transferBusy ? "Working…" : "Export tree"}
          </button>
          <button
            type="button"
            disabled={transferBusy || busy}
            onClick={() => importInputRef.current?.click()}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            Import tree file
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {transferMessage && (
        <p className="mt-2 text-sm text-green-700">{transferMessage}</p>
      )}
    </div>
  );
}
