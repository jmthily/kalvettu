"use client";

import {
  importGroupTempIds,
  type ImportIncludeGroup,
} from "@/lib/family-import-tree";
import type { FamilyImportPreviewPerson } from "@/lib/types";

const GROUPS: Array<{ id: ImportIncludeGroup; label: string }> = [
  { id: "parents", label: "Parents" },
  { id: "partner", label: "Memorial row (partner)" },
  { id: "siblings", label: "Siblings" },
  { id: "memorial_children", label: "Memorial’s children" },
  { id: "sibling_children", label: "Siblings’ children" },
  { id: "memorial_grandchildren", label: "Memorial’s grandchildren" },
  { id: "sibling_grandchildren", label: "Siblings’ grandchildren" },
  { id: "memorial_great_grandchildren", label: "Memorial’s great‑grandchildren" },
  { id: "sibling_great_grandchildren", label: "Siblings’ great‑grandchildren" },
  { id: "all", label: "Whole tree" },
];

export function ImportFamilyIncludeControls({
  people,
  includedIds,
  onChange,
}: {
  people: FamilyImportPreviewPerson[];
  includedIds: string[];
  onChange: (next: string[]) => void;
}) {
  const included = new Set(includedIds);

  function toggleGroup(group: ImportIncludeGroup, include: boolean) {
    const ids = importGroupTempIds(people, group);
    const next = new Set(includedIds);
    for (const id of ids) {
      if (include) next.add(id);
      else next.delete(id);
    }
    if (include && group === "sibling_children") {
      for (const id of importGroupTempIds(people, "siblings")) next.add(id);
    }
    onChange([...next]);
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-700">
        Same levels as the live family tree. Import fills partner and parents so
        you can skip manual setup. Click people on the tree or use the toggles
        below.
      </p>
      <div className="flex flex-wrap gap-2">
        {GROUPS.map((group) => {
          const ids = importGroupTempIds(people, group.id);
          if (ids.length === 0) return null;
          const allOn = ids.every((id) => included.has(id));
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => toggleGroup(group.id, !allOn)}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                allOn
                  ? "bg-maroon-700 text-white"
                  : "border border-maroon-300 text-maroon-800 hover:bg-maroon-50"
              }`}
            >
              {allOn ? "Remove" : "Include"} {group.label.toLowerCase()}
            </button>
          );
        })}
      </div>
    </div>
  );
}