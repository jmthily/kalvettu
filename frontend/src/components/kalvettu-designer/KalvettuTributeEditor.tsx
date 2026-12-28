"use client";

import { TributeBookStyleEditor } from "@/components/TributeBookStyleEditor";
import { TributeBookLeafPreview } from "@/components/TributeBookLeafPreview";
import { KalvettuPageNumberControls } from "@/components/KalvettuPageNumberControls";
import { SectionSaveBar } from "@/components/SectionSaveBar";
import { FocusEditLinks } from "@/components/kalvettu-designer/FocusEditLinks";
import { formatDate } from "@/lib/utils";
import {
  connectTributePages,
  sharedPagePartners,
} from "@/lib/book-tributes";
import {
  resolveTributeBookStyle,
  type TributeBookPageStyle,
} from "@/lib/kalvettu-book-config";

import { useKalvettuDesigner } from "@/components/kalvettu-designer/KalvettuDesignerContext";
import { MoveButtons } from "@/components/ui/MoveButtons";

export function KalvettuTributeEditor() {
  const {
    editFocus,
    workspacePath,
    showEdit,
    approved,
    allMedia,
    tributeMode,
    setTributeMode,
    selectedTributeIds,
    setSelectedTributeIds,
    tributesBook,
    setTributesBook,
    openTributeStyleId,
    setOpenTributeStyleId,
    tributeLeafIndexSafe,
    tributePreviewPart,
    tributeBookLeaves,
    currentTributeLeaf,
    previewTributes,
    openTributeDesignerLeaf,
    markDirty,
    toggleTribute,
    moveSelectedTribute,
    uploadKalvettuImage,
    handleSave,
    saving,
    dirty,
    openTributes,
    setOpenTributes,
    selectedOrderedTributes,
    isVis,
    setVis,
    styleOf,
    setStyleOf,
  } = useKalvettuDesigner();

  return (
    <>
        {/* Tributes section */}
        {showEdit("tributes") && (
        <section
          className={`space-y-3 rounded-xl border p-4 transition ${
            isVis("tributes")
              ? "border-stone-200 bg-white"
              : "border-stone-200/80 bg-stone-50/80 opacity-80"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-cream-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-maroon-400">
                  <input
                    type="checkbox"
                    checked={isVis("tributes")}
                    onChange={(e) => setVis("tributes", e.target.checked)}
                    className="accent-maroon-700"
                  />
                  Display in Kalvettu
                </label>
                <h2 className="font-medium text-maroon-900">
                  5. Memories &amp; Tributes ({previewTributes.length} included)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Each tribute starts on its own leaf. Type fills the A5 page
                automatically, and leftover text continues onto the next leaf.
                Use{" "}
                <span className="font-medium text-stone-700">
                  Same page as…
                </span>{" "}
                to stack 2+ short tributes together. Click a leaf to change
                the displayed name and background.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <FocusEditLinks
                href={`${workspacePath}?edit=tributes`}
                largeWorkspace={editFocus === "tributes"}
              />
              <button
                type="button"
                onClick={() => setOpenTributes((v) => !v)}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
              >
                {openTributes || editFocus === "tributes"
                  ? "▾ Collapse"
                  : "▸ Manage tributes"}
              </button>
            </div>
          </div>

          {(openTributes || editFocus === "tributes") && (
          <div className="space-y-3 border-t border-stone-100 pt-3">

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="tribute-mode"
                checked={tributeMode === "all"}
                onChange={() => {
                  setTributeMode("all");
                  markDirty();
                }}
              />
              All approved tributes ({approved.length})
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="tribute-mode"
                checked={tributeMode === "selected"}
                onChange={() => {
                  setTributeMode("selected");
                  markDirty();
                }}
              />
              Selected only ({previewTributes.length})
            </label>
          </div>

          {tributeBookLeaves.length > 0 ? (
            <div className="space-y-2 rounded-lg border border-maroon-100 bg-cream-50/70 p-3">
              <p className="text-xs font-medium text-maroon-900">
                Tribute pages — {tributeBookLeaves.length} automatic{" "}
                {tributeBookLeaves.length === 1 ? "leaf" : "leaves"}. Click a
                page to view it. Images on a tribute appear on that leaf.
              </p>
              <div className="flex flex-wrap gap-2">
                {tributeBookLeaves.map((leaf, pageIdx) => {
                  const active = pageIdx === tributeLeafIndexSafe;
                  return (
                    <button
                      key={leaf.id}
                      type="button"
                      onClick={() => openTributeDesignerLeaf(pageIdx)}
                      className={`rounded-md border bg-white p-1 text-left ${
                        active
                          ? "border-maroon-600 ring-2 ring-maroon-200"
                          : "border-stone-200 hover:border-maroon-300"
                      }`}
                      aria-pressed={active}
                      aria-label={`View tribute page ${pageIdx + 1}`}
                    >
                      <div className="relative h-[148px] w-[104px] overflow-hidden rounded-sm bg-gradient-to-b from-[#fffdf8] to-[#faf5ea]">
                        <div
                          className="pointer-events-none absolute left-0 top-0 origin-top-left"
                          style={{
                            width: 240,
                            height: 340,
                            transform: "scale(0.4333)",
                          }}
                        >
                          <div className="kalvettu-tribute-designer-leaf h-full w-full p-2">
                            <TributeBookLeafPreview
                              leaf={leaf}
                              tributesBook={tributesBook}
                              media={allMedia}
                            />
                          </div>
                        </div>
                      </div>
                      <p className="mt-1 max-w-[104px] truncate text-center text-[10px] font-medium text-stone-600">
                        Page {pageIdx + 1}
                      </p>
                    </button>
                  );
                })}
              </div>
              {currentTributeLeaf ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-maroon-200 bg-maroon-50/40 p-3">
                  {tributeBookLeaves.length > 1 ? (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={tributeLeafIndexSafe <= 0}
                        onClick={() =>
                          openTributeDesignerLeaf(tributeLeafIndexSafe - 1)
                        }
                        className="rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 disabled:opacity-40"
                      >
                        Previous page
                      </button>
                      <p className="text-[11px] font-medium text-maroon-900">
                        Page {tributeLeafIndexSafe + 1} of{" "}
                        {tributeBookLeaves.length}
                        {currentTributeLeaf.title
                          ? ` · ${currentTributeLeaf.title}`
                          : ""}
                      </p>
                      <button
                        type="button"
                        disabled={
                          tributeLeafIndexSafe >= tributeBookLeaves.length - 1
                        }
                        onClick={() =>
                          openTributeDesignerLeaf(tributeLeafIndexSafe + 1)
                        }
                        className="rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 disabled:opacity-40"
                      >
                        Next page
                      </button>
                    </div>
                  ) : null}
                  <div
                    className="relative w-full overflow-hidden rounded-lg border border-stone-300 bg-gradient-to-b from-[#fffdf8] to-[#faf5ea] shadow-md"
                    style={{
                      maxWidth: currentTributeLeaf.shared ? 280 : 240,
                      aspectRatio: "148 / 210",
                      minHeight: currentTributeLeaf.shared ? 320 : 280,
                    }}
                  >
                    <div className="kalvettu-tribute-designer-leaf absolute inset-0 box-border overflow-hidden p-2.5">
                      <TributeBookLeafPreview
                        leaf={currentTributeLeaf}
                        tributesBook={tributesBook}
                        media={allMedia}
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              No tributes included in the book.
            </p>
          )}

          <div className="space-y-1.5 rounded-lg border border-maroon-200/60 bg-maroon-50/30 p-2.5">
            <p className="text-xs font-medium text-maroon-900">
              Name and background for tribute pages
            </p>
            <p className="text-[11px] text-stone-500">
              Type fills each A5 leaf automatically. Headings stay bold. If a
              tribute overflows, the extra text continues onto the next page.
            </p>
            <TributeBookStyleEditor
              value={tributesBook.defaults ?? {}}
              media={allMedia}
              onUploadImage={uploadKalvettuImage}
              tribute={approved[0] ?? null}
              defaultFromName={approved[0]?.name || "Sample tribute"}
              onChange={(next) => {
                setTributesBook((prev) => ({ ...prev, defaults: next }));
                markDirty();
              }}
            />
            <KalvettuPageNumberControls
              showPageNumber={styleOf("tributes").showPageNumber}
              pageNumberPosition={styleOf("tributes").pageNumberPosition}
              onChange={({ showPageNumber, pageNumberPosition }) =>
                setStyleOf("tributes", {
                  ...styleOf("tributes"),
                  showPageNumber,
                  pageNumberPosition,
                })
              }
            />
          </div>

          {tributeMode === "selected" && (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setSelectedTributeIds(approved.map((t) => t.tributeId));
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setSelectedTributeIds([]);
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                >
                  Clear
                </button>
              </div>

              {selectedOrderedTributes.length > 0 && (
                <div className="border-t border-stone-100 pt-3">
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
                    Tribute page order
                  </h3>
                  <ol className="space-y-2">
                    {selectedOrderedTributes.map((t, index) => (
                      <li
                        key={t.tributeId}
                        className="flex items-center gap-2 rounded-lg border border-maroon-100 bg-maroon-50/40 px-3 py-2"
                      >
                        <span className="w-6 shrink-0 text-xs text-stone-400">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-stone-800">
                          {tributesBook.byTributeId?.[t.tributeId]?.fromName ||
                            t.name ||
                            "Anonymous"}
                        </span>
                        <MoveButtons
                          label={
                            tributesBook.byTributeId?.[t.tributeId]?.fromName ||
                            t.name ||
                            "Anonymous"
                          }
                          index={index}
                          count={selectedOrderedTributes.length}
                          direction="row"
                          upAriaLabel="Move up"
                          downAriaLabel="Move down"
                          buttonClassName="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                          onMove={(direction) =>
                            moveSelectedTribute(index, direction)
                          }
                        />
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}

          <ul className="space-y-2">
            {approved.length === 0 && (
              <li className="text-sm text-stone-500">
                No approved tributes yet.
              </li>
            )}
            {approved.map((t) => {
              const checked = selectedTributeIds.includes(t.tributeId);
              const styleOpen = openTributeStyleId === t.tributeId;
              const perStyle: TributeBookPageStyle =
                tributesBook.byTributeId?.[t.tributeId] ?? {};
              const included =
                tributeMode === "all" || checked;
              const partners = sharedPagePartners(
                t.tributeId,
                tributesBook.sharedPages
              );
              const shareWith = partners[0] ?? "";
              const otherIncluded = previewTributes.filter(
                (o) => o.tributeId !== t.tributeId
              );
              return (
                <li
                  id={`tribute-designer-${t.tributeId}`}
                  key={t.tributeId}
                  className={`rounded-lg border px-3 py-2 ${
                    included
                      ? partners.length
                        ? "border-maroon-200 bg-maroon-50/40"
                        : "border-stone-200 bg-white"
                      : "border-stone-100 bg-stone-50/80 opacity-70"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {tributeMode === "selected" && (
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        onChange={() => toggleTribute(t.tributeId)}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-sm font-medium text-stone-800">
                        {perStyle.fromName || t.name || "Anonymous"}
                        {t.relationship ? (
                          <span className="font-normal text-stone-500">
                            {" "}
                            · {t.relationship}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-stone-400">
                        {formatDate(t.createdAt)}
                        {perStyle.backgroundImageRef ? " · bg image" : ""}
                        {partners.length
                          ? ` · shared page (+${partners.length})`
                          : ""}
                      </p>
                      {included && otherIncluded.length > 0 && (
                        <label className="flex max-w-md flex-col gap-0.5">
                          <span className="text-[10px] font-medium text-stone-600">
                            Same page as…
                          </span>
                          <select
                            value={shareWith}
                            onChange={(e) => {
                              const partnerId = e.target.value || null;
                              setTributesBook((prev) => ({
                                ...prev,
                                sharedPages: connectTributePages(
                                  prev.sharedPages,
                                  t.tributeId,
                                  partnerId
                                ),
                              }));
                              markDirty();
                            }}
                            className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
                          >
                            <option value="">Own page (alone)</option>
                            {otherIncluded.map((o) => {
                              const label =
                                tributesBook.byTributeId?.[o.tributeId]
                                  ?.fromName ||
                                o.name ||
                                "Anonymous";
                              return (
                                <option
                                  key={o.tributeId}
                                  value={o.tributeId}
                                >
                                  {label}
                                </option>
                              );
                            })}
                          </select>
                        </label>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenTributeStyleId((id) =>
                          id === t.tributeId ? null : t.tributeId
                        )
                      }
                      className="rounded border border-maroon-400 bg-maroon-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-maroon-800"
                    >
                      {styleOpen ? "Hide name & background" : "Name & background"}
                    </button>
                  </div>
                  {styleOpen && (
                    <div className="mt-2 border-t border-stone-100 pt-2">
                      <TributeBookStyleEditor
                        value={perStyle}
                        baseStyle={tributesBook.defaults}
                        defaultFromName={t.name || undefined}
                        media={allMedia}
                        onUploadImage={uploadKalvettuImage}
                        tribute={t}
                        pageTributes={
                          tributeBookLeaves.find((leaf) =>
                            leaf.tributes.some((x) => x.tributeId === t.tributeId)
                          )?.tributes ?? [t]
                        }
                        styleForTribute={(id) =>
                          resolveTributeBookStyle(tributesBook, id)
                        }
                        previewPart={
                          openTributeStyleId === t.tributeId
                            ? tributePreviewPart
                            : 1
                        }
                        onChange={(next) => {
                          setTributesBook((prev) => ({
                            ...prev,
                            byTributeId: {
                              ...(prev.byTributeId ?? {}),
                              [t.tributeId]: next,
                            },
                          }));
                          markDirty();
                        }}
                      />
                      {Object.keys(perStyle).length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setTributesBook((prev) => {
                              const nextMap = {
                                ...(prev.byTributeId ?? {}),
                              };
                              delete nextMap[t.tributeId];
                              return { ...prev, byTributeId: nextMap };
                            });
                            markDirty();
                          }}
                          className="mt-1.5 text-[11px] text-red-700 underline hover:text-red-800"
                        >
                          Clear this tribute’s overrides (use defaults)
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          </div>
          )}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}
    </>
  );
}
