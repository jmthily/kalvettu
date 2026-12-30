"use client";

import {
  importGroupTempIds,
  type ImportIncludeGroup,
} from "@/lib/family-import-tree";
import type { FamilyImportPreviewPerson } from "@/lib/types";

const GROUPS: Array<{ id: ImportIncludeGroup; label: string }> = [
  { id: "parents", label: "Parents" },
  { id: "partner", label: "Partner" },
  { id: "siblings", label: "Siblings" },
  { id: "siblingChildren", label: "Siblings’ children" },
  { id: "descendants", label: "Children & descendants" },
  { id: "others", label: "Other relatives" },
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
    if (include && group === "siblingChildren") {
      for (const id of importGroupTempIds(people, "siblings")) next.add(id);
    }
    onChange([...next]);
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-700">
        Include other family members so the same links come across. Click a
        person on the tree to add or remove them.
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
