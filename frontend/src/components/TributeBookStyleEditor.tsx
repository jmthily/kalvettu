"use client";

import { useEffect, useMemo, useState } from "react";
import { NumberStepper } from "@/components/NumberStepper";
import { TributeBookLeafPreview } from "@/components/TributeBookLeafPreview";
import { useTributeBookMeasureTick } from "@/hooks/useTributeBookMeasureTick";
import { splitTributeForBook, type TributeBookLeaf } from "@/lib/book-tributes";
import {
  applySharedTributeFormatting,
  type TributeBookPageStyle,
} from "@/lib/kalvettu-book-config";
import type { MediaItem, Tribute } from "@/lib/types";

/** Name, background, and live A5 preview. Type and pages fill automatically. */
export function TributeBookStyleEditor({
  value,
  onChange,
  media,
  onUploadImage,
  uploading,
  defaultFromName,
  tribute,
  baseStyle,
  pageTributes,
  styleForTribute,
  previewPart,
}: {
  value: TributeBookPageStyle;
  onChange: (next: TributeBookPageStyle) => void;
  media: MediaItem[];
  onUploadImage?: (file: File) => Promise<string | null>;
  uploading?: boolean;
  defaultFromName?: string;
  /** When set, show a live A5 preview of this tribute with the current style. */
  tribute?: Tribute | null;
  /** Section defaults merged under `value` for preview (per-tribute overrides). */
  baseStyle?: TributeBookPageStyle;
  /**
   * Full A5 leaf contents (this tribute + any “Same page as” partners).
   * When length > 1, preview matches Kalvettu book shared-page layout.
   */
  pageTributes?: Tribute[];
  /** Resolve saved style for partner tributes on a shared leaf. */
  styleForTribute?: (tributeId: string) => TributeBookPageStyle;
  /** When set, open the matching continuation page of a multi-page tribute. */
  previewPart?: number;
}) {
  const [showPreview, setShowPreview] = useState(true);
  const [previewPage, setPreviewPage] = useState(1);
  const photos = media.filter((m) => m.mediaType === "photo");

  // If tribute arrives after first paint (defaults panel), keep preview on.
  useEffect(() => {
    if (tribute) setShowPreview(true);
  }, [tribute?.tributeId]);

  useEffect(() => {
    if (previewPart && previewPart >= 1) setPreviewPage(previewPart);
  }, [previewPart, tribute?.tributeId]);

  const mergedStyle: TributeBookPageStyle = useMemo(
    () => applySharedTributeFormatting(baseStyle, value),
    [baseStyle, value]
  );

  const leafTributes = useMemo(() => {
    if (pageTributes && pageTributes.length > 0) return pageTributes;
    return tribute ? [tribute] : [];
  }, [pageTributes, tribute]);

  const isSharedLeaf = leafTributes.length > 1;

  const tributeMeasureTick = useTributeBookMeasureTick();
  const parts = useMemo(() => {
    if (!tribute || isSharedLeaf) return [];
    return splitTributeForBook(tribute, mergedStyle);
  }, [tribute, mergedStyle, isSharedLeaf, tributeMeasureTick]);

  const activePart = parts.find((p) => p.part === previewPage) ?? parts[0];

  const previewLeaf: TributeBookLeaf | null = isSharedLeaf
    ? {
        id: "style-preview-shared",
        title: "",
        tributes: leafTributes,
        part: 1,
        totalParts: 1,
        shared: true,
      }
    : tribute && activePart
      ? {
          id: "style-preview",
          title: "",
          tributes: [tribute],
          part: activePart.part,
          totalParts: activePart.totalParts,
          content: activePart.content,
          shared: false,
        }
      : null;

  function styleOnLeaf(t: Tribute): TributeBookPageStyle {
    if (tribute && t.tributeId === tribute.tributeId) return mergedStyle;
    return applySharedTributeFormatting(
      baseStyle,
      styleForTribute?.(t.tributeId)
    );
  }

  function patch(partial: Partial<TributeBookPageStyle>) {
    onChange({ ...value, ...partial });
  }

  const controls = (
    <div className="space-y-2">
      <div className="space-y-1.5 rounded border border-stone-100 bg-stone-50/80 p-2">
        <p className="text-[11px] font-medium text-stone-700">
          “Tribute from …” line
        </p>
        <label className="block">
          <span className="text-[10px] text-stone-500">
            Name text (optional override)
          </span>
          <input
            type="text"
            value={value.fromName ?? ""}
            onChange={(e) => patch({ fromName: e.target.value || undefined })}
            placeholder={defaultFromName || "e.g. Family / Cousin Anbu"}
            className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1.5 text-xs"
          />
        </label>
        <p className="text-[10px] leading-snug text-stone-500">
          Type fills the A5 leaf automatically. Long tributes continue onto
          the next page. The heading stays bold.
        </p>
      </div>

      <div className="space-y-1.5 border-t border-stone-100 pt-2">
        <p className="text-[10px] font-medium text-stone-600">
          Background image
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={value.backgroundImageRef ?? ""}
            onChange={(e) =>
              patch({
                backgroundImageRef: e.target.value || undefined,
              })
            }
            className="min-w-0 flex-1 rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">No background image</option>
            {photos.map((m, idx) => {
              const raw = (m.caption?.trim() || `Photo ${idx + 1}`).replace(
                /^\[kalvettu-book\]\s*/i,
                ""
              );
              return (
                <option key={m.mediaId} value={`media:${m.mediaId}`}>
                  {raw.length > 40 ? `${raw.slice(0, 38)}…` : raw}
                </option>
              );
            })}
          </select>
          {onUploadImage && (
            <label className="cursor-pointer rounded border border-maroon-300 bg-maroon-50 px-2 py-1.5 text-[11px] font-medium text-maroon-800 hover:bg-maroon-100">
              {uploading ? "Uploading…" : "Upload"}
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file || !onUploadImage) return;
                  const ref = await onUploadImage(file);
                  if (ref) patch({ backgroundImageRef: ref });
                }}
              />
            </label>
          )}
        </div>
        {(value.backgroundImageRef || mergedStyle.backgroundImageRef) && (
          <div className="grid gap-2 sm:grid-cols-2">
            <NumberStepper
              label="Background opacity"
              suffix="%"
              value={Math.round(
                (value.backgroundOpacity ??
                  mergedStyle.backgroundOpacity ??
                  0.22) * 100
              )}
              min={5}
              max={80}
              step={5}
              onChange={(pct) => patch({ backgroundOpacity: pct / 100 })}
            />
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] text-stone-500">Fit</span>
              <select
                value={
                  value.backgroundFit ?? mergedStyle.backgroundFit ?? "cover"
                }
                onChange={(e) =>
                  patch({
                    backgroundFit: e.target.value as "cover" | "contain",
                  })
                }
                className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
              >
                <option value="cover">Fill page</option>
                <option value="contain">Fit inside</option>
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );

  const previewPanel =
    leafTributes.length > 0 && showPreview ? (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-maroon-200 bg-maroon-50/40 p-3">
        <p className="w-full text-center text-[11px] font-semibold text-maroon-900">
          View page (A5 preview)
          {isSharedLeaf ? ` · ${leafTributes.length} tributes` : ""}
        </p>
        <div
          className="relative w-full overflow-hidden rounded-lg border border-stone-300 bg-gradient-to-b from-[#fffdf8] to-[#faf5ea] shadow-md"
          style={{
            maxWidth: isSharedLeaf ? 280 : 240,
            aspectRatio: "148 / 210",
            minHeight: isSharedLeaf ? 320 : 280,
          }}
        >
          <div className="absolute inset-0 box-border overflow-hidden p-2.5">
            {previewLeaf ? (
              <TributeBookLeafPreview
                leaf={previewLeaf}
                media={media}
                styleForTribute={(id) => {
                  const match = leafTributes.find((t) => t.tributeId === id);
                  return match ? styleOnLeaf(match) : mergedStyle;
                }}
              />
            ) : (
              <p className="text-center text-xs text-stone-400">
                No tribute content to preview
              </p>
            )}
          </div>
        </div>
        {!isSharedLeaf && parts.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {parts.map((partSlice) => (
              <button
                key={partSlice.part}
                type="button"
                onClick={() => setPreviewPage(partSlice.part)}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                  previewPage === partSlice.part
                    ? "border-maroon-600 bg-maroon-700 text-white"
                    : "border-stone-300 bg-white text-stone-700"
                }`}
              >
                Page {partSlice.part}
              </button>
            ))}
          </div>
        )}
        <p className="text-center text-[10px] leading-snug text-stone-600">
          {isSharedLeaf
            ? "Same leaf as Kalvettu book view (shared page)"
            : parts.length <= 1
              ? "Fits on 1 page"
              : `Continues onto ${parts.length} pages so the tribute stays readable`}
        </p>
      </div>
    ) : null;

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-maroon-900">
          Name and background {tribute ? "& view page" : ""}
        </p>
        {tribute ? (
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="rounded-lg border border-maroon-400 bg-maroon-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-maroon-800"
          >
            {showPreview ? "Hide view page" : "View page"}
          </button>
        ) : (
          <p className="text-[10px] text-stone-500">
            Open a tribute to change its name and background
          </p>
        )}
      </div>

      {/* Preview first so it isn’t buried under long controls */}
      {previewPanel}

      {controls}
    </div>
  );
}
