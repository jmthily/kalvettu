"use client";

import {
  normalizePageNumberPosition,
  normalizeShowPageNumber,
  type PageNumberPosition,
} from "@/lib/kalvettu-book-config";

export function KalvettuPageNumberControls({
  showPageNumber,
  pageNumberPosition,
  onChange,
}: {
  showPageNumber?: boolean;
  pageNumberPosition?: PageNumberPosition;
  onChange: (next: {
    showPageNumber: boolean;
    pageNumberPosition: PageNumberPosition;
  }) => void;
}) {
  const shown = normalizeShowPageNumber(showPageNumber);
  const position = normalizePageNumberPosition(pageNumberPosition);

  return (
    <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
      <span className="font-medium text-stone-700">Page number</span>
      <p className="text-[11px] text-stone-500">
        Hide the number on this page when it covers the words.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            [true, "Show (default)"],
            [false, "Hide"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={label}
            type="button"
            onClick={() =>
              onChange({ showPageNumber: value, pageNumberPosition: position })
            }
            className={`rounded-lg px-2.5 py-1 text-xs ${
              shown === value
                ? "bg-maroon-700 text-white"
                : "border border-stone-300 text-stone-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {shown && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["bottom", "Bottom (default)"],
              ["top", "Top"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() =>
                onChange({
                  showPageNumber: true,
                  pageNumberPosition: value,
                })
              }
              className={`rounded-lg px-2.5 py-1 text-xs ${
                position === value
                  ? "bg-maroon-700 text-white"
                  : "border border-stone-300 text-stone-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
