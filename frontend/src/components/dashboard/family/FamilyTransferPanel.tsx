"use client";

import type { RefObject } from "react";

export type FamilyTransferPanelProps = {
  transferBusy: boolean;
  handleExportTree: () => void;
  importInputRef: RefObject<HTMLInputElement | null>;
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  transferMessage: string | null;
};

export function FamilyTransferPanel({
  transferBusy,
  handleExportTree,
  importInputRef,
  handleImportFile,
  transferMessage,
}: FamilyTransferPanelProps) {

  return (
      <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h3 className="font-serif text-base text-maroon-800">
          Export / import family tree
        </h3>
        <p className="mt-1 text-sm text-stone-600">
          Download this tree as a JSON file, then import it on another memorial
          (for example a spouse created separately). Photos are not copied —
          relationship labels may need a quick edit after import.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={transferBusy}
            onClick={() => void handleExportTree()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {transferBusy ? "Working…" : "Export tree"}
          </button>
          <button
            type="button"
            disabled={transferBusy}
            onClick={() => importInputRef.current?.click()}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            Import tree
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>
        {transferMessage && (
          <p className="mt-2 text-sm text-green-700">{transferMessage}</p>
        )}
      </div>
  );
}
