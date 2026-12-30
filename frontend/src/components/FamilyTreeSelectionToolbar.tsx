"use client";

import { useMemo, useState } from "react";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import {
  downloadSelectionJson,
  filterMembersForSelection,
  memorialFilenameStem,
} from "@/lib/family-tree-selection";
import type { FamilyMember, Memorial } from "@/lib/types";

type Props = {
  memorial: Memorial;
  members: FamilyMember[];
  selectedIds: string[];
  filenameStem?: string;
  className?: string;
};

export function FamilyTreeSelectionToolbar({
  memorial,
  members,
  selectedIds,
  filenameStem,
  className = "mb-3",
}: Props) {
  const [pdfOpen, setPdfOpen] = useState(false);
  const filtered = useMemo(
    () => filterMembersForSelection(members, selectedIds),
    [members, selectedIds]
  );
  const stem = filenameStem ?? memorialFilenameStem(memorial);

  if (selectedIds.length === 0) return null;

  return (
    <div className={className}>
      <div className="flex flex-col gap-2 rounded-xl border border-maroon-200 bg-maroon-50/50 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-sm text-stone-700">
          <span className="font-medium text-maroon-800">
            {selectedIds.length}
          </span>{" "}
          selected — click a person to add or remove their branch below them
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadSelectionJson(memorial, members, selectedIds, stem)
            }
            className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-sm text-maroon-800 hover:bg-maroon-50"
          >
            Download JSON
          </button>
          <button
            type="button"
            onClick={() => setPdfOpen((open) => !open)}
            className="rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800"
          >
            {pdfOpen ? "Hide PDF options" : "Save selection as PDF"}
          </button>
        </div>
      </div>

      {pdfOpen && filtered.length > 0 && (
        <div className="mt-3 rounded-xl border border-stone-200 bg-white p-3">
          <p className="mb-2 text-sm font-medium text-maroon-800">
            Selected branch — use Print / Save as PDF
          </p>
          <FamilyTreeView
            memorial={memorial}
            members={filtered}
            interactive={false}
            showPrintControls
            interactiveHint=""
          />
        </div>
      )}
    </div>
  );
}