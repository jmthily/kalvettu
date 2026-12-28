"use client";

import {
  MEMORIAL_SECTION_LABELS,
  type MemorialSectionKey,
} from "@/lib/memorial-sections";
import type { Dispatch, SetStateAction } from "react";
import { MoveButtons } from "@/components/ui/MoveButtons";

export type EditSectionOrderSectionProps = {
  sectionOrder: MemorialSectionKey[];
  sectionExpanded: Record<MemorialSectionKey, boolean>;
  setSectionExpanded: Dispatch<SetStateAction<Record<MemorialSectionKey, boolean>>>;
  moveSection: (index: number, direction: -1 | 1) => void;
  canSectionDefaults?: boolean;
};

export function EditSectionOrderSection({
  sectionOrder,
  sectionExpanded,
  setSectionExpanded,
  moveSection,
  canSectionDefaults = true,
}: EditSectionOrderSectionProps) {

  return (
          <div className="rounded-xl border border-stone-200 bg-cream-50/80 p-4">
            <p className="text-sm font-medium text-stone-800">
              Memorial page section order &amp; expand/collapse defaults
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Controls the order of sections on the public memorial page and in
              book view
              {canSectionDefaults
                ? ", and whether each section starts expanded or collapsed when the page loads"
                : ""}
              . Use ↑ ↓ to rearrange, then save.
            </p>
            <ol className="mt-3 space-y-2">
              {sectionOrder.map((key, index) => (
                <li
                  key={key}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2"
                >
                  <span className="w-5 shrink-0 text-xs text-stone-400">
                    {index + 1}.
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-stone-800">
                    {MEMORIAL_SECTION_LABELS[key]}
                  </span>
                  {canSectionDefaults ? (
                  <select
                    aria-label={`${MEMORIAL_SECTION_LABELS[key]} initial state`}
                    value={sectionExpanded[key] ? "expanded" : "collapsed"}
                    onChange={(e) =>
                      setSectionExpanded((prev) => ({
                        ...prev,
                        [key]: e.target.value === "expanded",
                      }))
                    }
                    className="rounded border border-stone-200 bg-cream-50/60 px-2 py-1 text-xs text-stone-700"
                  >
                    <option value="expanded">Expanded on load</option>
                    <option value="collapsed">Collapsed on load</option>
                  </select>
                  ) : null}
                  <MoveButtons
                    label={MEMORIAL_SECTION_LABELS[key]}
                    index={index}
                    count={sectionOrder.length}
                    onMove={(direction) => moveSection(index, direction)}
                  />
                </li>
              ))}
            </ol>
          </div>
  );
}
