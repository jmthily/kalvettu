"use client";

import { KalvettuSectionEditor } from "@/components/KalvettuSectionDesigner";
import { SectionSaveBar } from "@/components/SectionSaveBar";
import {
  CUSTOM_PAGE_PLACEMENT_OPTIONS,
  type CustomBookPage,
  type CustomBookPagePlacement,
} from "@/lib/kalvettu-book-config";

import { useKalvettuDesigner } from "@/components/kalvettu-designer/KalvettuDesignerContext";
import { MoveButtons } from "@/components/ui/MoveButtons";
import { moveItem } from "@/lib/move-item";

export function KalvettuCustomPagesEditor() {
  const {
    editFocus,
    workspacePath,
    allMedia,
    pageFrame,
    customPages,
    setCustomPages,
    markDirty,
    uploadKalvettuImage,
    handleSave,
    saving,
    dirty,
    openCustomPages,
    setOpenCustomPages,
    coverTopUrl,
    coverBottomUrl,
  } = useKalvettuDesigner();

  return (
    <>
        {/* Custom Pages (images, diagrams, formatted text, freeform A5 canvas) */}
        {(!editFocus || editFocus.startsWith("custom-")) && (
        <section className="space-y-3 rounded-xl border border-gold-300/70 bg-cream-50/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-medium text-maroon-900">
                Custom Pages ({customPages.length}) — Images, Diagrams &amp; Freeform Layouts
              </h2>
              <p className="text-xs text-stone-500">
                Add any extra A5 page — insert uploaded images or diagrams,
                format text, or design freely on the A5 canvas. Use Place to put
                it at the beginning (after front cover), near the end (before
                back cover), or between chapters. Use ↑ Earlier / ↓ Later to
                reorder pages that share the same place.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const nextNum = customPages.length + 1;
                  const newPage: CustomBookPage = {
                    id: `custom-${Date.now()}`,
                    title: `Custom Page ${nextNum}`,
                    visible: true,
                    placement: "before-back-cover",
                    text: "",
                    style: {},
                  };
                  setCustomPages((prev) => [...prev, newPage]);
                  setOpenCustomPages(true);
                  markDirty();
                }}
                className="rounded-lg bg-maroon-700 px-3 py-1 text-xs font-medium text-white hover:bg-maroon-800"
              >
                + Add custom page
              </button>
              <button
                type="button"
                onClick={() => setOpenCustomPages((v) => !v)}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
              >
                {openCustomPages ? "▾ Collapse" : "▸ Expand"}
              </button>
            </div>
          </div>

          {(openCustomPages || editFocus.startsWith("custom-")) &&
          (customPages.length === 0 ? (
            <p className="text-xs text-stone-500">
              No custom pages added yet. Click &ldquo;+ Add custom page&rdquo;
              to create a page with images, diagrams, or formatted text.
            </p>
          ) : (
            <div className="space-y-3">
              {customPages
                .filter(
                  (cp) => !editFocus || editFocus === `custom-${cp.id}`
                )
                .map((cp, idx) => (
                <div key={cp.id} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs">
                    <label className="flex flex-1 min-w-[160px] items-center gap-1.5">
                      <span className="shrink-0 font-medium text-stone-600">
                        Page title:
                      </span>
                      <input
                        type="text"
                        value={cp.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomPages((prev) =>
                            prev.map((p) =>
                              p.id === cp.id ? { ...p, title: val } : p
                            )
                          );
                          markDirty();
                        }}
                        placeholder={`Custom Page ${idx + 1}`}
                        className="w-full rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="shrink-0 font-medium text-stone-600">
                        Place:
                      </span>
                      <select
                        value={cp.placement}
                        onChange={(e) => {
                          const val = e.target
                            .value as CustomBookPagePlacement;
                          setCustomPages((prev) =>
                            prev.map((p) =>
                              p.id === cp.id ? { ...p, placement: val } : p
                            )
                          );
                          markDirty();
                        }}
                        className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                      >
                        {CUSTOM_PAGE_PLACEMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="flex items-center gap-1">
                      <MoveButtons
                        label={cp.title || `Custom Page ${idx + 1}`}
                        index={idx}
                        count={customPages.length}
                        direction="row"
                        upText="↑ Earlier"
                        downText="↓ Later"
                        upAriaLabel="Move custom page earlier in list"
                        downAriaLabel="Move custom page later in list"
                        buttonClassName="rounded border border-stone-300 px-2 py-0.5 text-xs text-stone-700 hover:bg-stone-50 disabled:opacity-30"
                        onMove={(direction) => {
                          setCustomPages((prev) => moveItem(prev, idx, direction));
                          markDirty();
                        }}
                      />
                      <button
                        type="button"
                        aria-label={`Delete custom page ${cp.title || idx + 1}`}
                        onClick={() => {
                          const label = cp.title?.trim() || `Custom Page ${idx + 1}`;
                          if (
                            !window.confirm(
                              `Delete “${label}”? This removes it from the Kalvettu book. Save Kalvettu to keep the change.`
                            )
                          ) {
                            return;
                          }
                          setCustomPages((prev) =>
                            prev.filter((p) => p.id !== cp.id)
                          );
                          markDirty();
                        }}
                        className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <KalvettuSectionEditor
                    title={cp.title || `Custom Page ${idx + 1}`}
                    pageHeading={cp.title || `Custom Page ${idx + 1}`}
                    subtitle="Freeform A5 canvas. Choose parchment and a deity under the canvas, or upload new images."
                    placeholder="Write text or captions for this canvas page…"
                    value={cp.text}
                    style={cp.style}
                    visible={cp.visible}
                    lang="ta"
                    bookPageFrame={pageFrame}
                    coverTopUrl={coverTopUrl}
                    coverBottomUrl={coverBottomUrl}
                    media={allMedia}
                    onUploadImage={uploadKalvettuImage}
                    rows={4}
                    editKey={`custom-${cp.id}`}
                    workspacePath={workspacePath}
                    largeWorkspace={editFocus === `custom-${cp.id}`}
                    onToggleVisible={(v) => {
                      setCustomPages((prev) =>
                        prev.map((p) =>
                          p.id === cp.id ? { ...p, visible: v } : p
                        )
                      );
                      markDirty();
                    }}
                    onChangeText={(v) => {
                      setCustomPages((prev) =>
                        prev.map((p) =>
                          p.id === cp.id ? { ...p, text: v } : p
                        )
                      );
                      markDirty();
                    }}
                    onChangeStyle={(nextStyle) => {
                      setCustomPages((prev) =>
                        prev.map((p) =>
                          p.id === cp.id ? { ...p, style: nextStyle } : p
                        )
                      );
                      markDirty();
                    }}
                    onClear={() => {
                      setCustomPages((prev) =>
                        prev.filter((p) => p.id !== cp.id)
                      );
                      markDirty();
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}
    </>
  );
}
