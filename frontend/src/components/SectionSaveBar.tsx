"use client";

/** Compact save control for the end of each Kalvettu admin section. */
export function SectionSaveBar({
  onSave,
  saving,
  dirty,
  label = "Save this section",
}: {
  onSave: () => void | Promise<void>;
  saving: boolean;
  dirty: boolean;
  label?: string;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-maroon-200/70 bg-maroon-50/40 px-3 py-2">
      <p className="text-[11px] text-stone-600">
        {dirty ? (
          <span className="font-medium text-amber-800">
            Unsaved changes — save before leaving this section
          </span>
        ) : (
          "Section saved with the Kalvettu book"
        )}
      </p>
      <button
        type="button"
        onClick={() => void onSave()}
        disabled={saving || !dirty}
        className="rounded-lg bg-maroon-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
      >
        {saving ? "Saving…" : label}
      </button>
    </div>
  );
}
