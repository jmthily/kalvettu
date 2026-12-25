"use client";

import { useEffect, useMemo, useState } from "react";
import { NumberStepper } from "@/components/NumberStepper";
import { TributeCard } from "@/components/TributeCard";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import { splitTributeForBook } from "@/lib/book-tributes";
import type { TributeBookPageStyle } from "@/lib/kalvettu-book-config";
import type { MediaItem, Tribute } from "@/lib/types";

/** Compact controls + live A5 preview for tribute leaves in Print Kalvettu. */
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
  /** When set, open the matching continuation page of a 2-page tribute. */
  previewPart?: 1 | 2;
}) {
  const [showPreview, setShowPreview] = useState(true);
  const [previewPage, setPreviewPage] = useState<1 | 2>(1);
  const photos = media.filter((m) => m.mediaType === "photo");

  // If tribute arrives after first paint (defaults panel), keep preview on.
  useEffect(() => {
    if (tribute) setShowPreview(true);
  }, [tribute?.tributeId]);

  useEffect(() => {
    if (previewPart === 1 || previewPart === 2) setPreviewPage(previewPart);
  }, [previewPart, tribute?.tributeId]);

  const mergedStyle: TributeBookPageStyle = useMemo(
    () => ({ ...(baseStyle ?? {}), ...value }),
    [baseStyle, value]
  );

  const leafTributes = useMemo(() => {
    if (pageTributes && pageTributes.length > 0) return pageTributes;
    return tribute ? [tribute] : [];
  }, [pageTributes, tribute]);

  const isSharedLeaf = leafTributes.length > 1;

  const parts = useMemo(() => {
    if (!tribute || isSharedLeaf) return [];
    return splitTributeForBook(tribute, mergedStyle);
  }, [tribute, mergedStyle, isSharedLeaf]);

  const activePart = parts.find((p) => p.part === previewPage) ?? parts[0];

  function styleOnLeaf(t: Tribute): TributeBookPageStyle {
    if (tribute && t.tributeId === tribute.tributeId) return mergedStyle;
    return {
      ...(baseStyle ?? {}),
      ...(styleForTribute?.(t.tributeId) ?? {}),
    };
  }

  const leafBgUrl = useMemo(() => {
    const first = leafTributes[0];
    if (!first) return null;
    const style = styleOnLeaf(first);
    return style.backgroundImageRef
      ? resolveCoverImageSrc(style.backgroundImageRef, { media })
      : null;
  }, [leafTributes, mergedStyle, baseStyle, styleForTribute, media, tribute]);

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
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-stone-500">From layout</span>
            <select
              value={value.fromLayout ?? mergedStyle.fromLayout ?? "inline"}
              onChange={(e) =>
                patch({
                  fromLayout: e.target.value as
                    | "inline"
                    | "stack"
                    | "nameOnly",
                })
              }
              className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
            >
              <option value="inline">One line</option>
              <option value="stack">Split: label + name</option>
              <option value="nameOnly">Name only</option>
            </select>
          </label>
          <NumberStepper
            label="From font"
            suffix="px"
            value={
              value.fromFontSize ??
              mergedStyle.fromFontSize ??
              Math.max(
                5,
                Math.round(
                  (value.fontSize ?? mergedStyle.fontSize ?? 13) * 1.05 * 2
                ) / 2
              )
            }
            min={5}
            max={20}
            step={0.5}
            onChange={(fromFontSize) => patch({ fromFontSize })}
          />
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-stone-500">Align</span>
            <select
              value={value.fromAlign ?? mergedStyle.fromAlign ?? "left"}
              onChange={(e) =>
                patch({
                  fromAlign: e.target.value as "left" | "center" | "right",
                })
              }
              className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <NumberStepper
            label="From X"
            suffix="px"
            value={value.fromOffsetX ?? mergedStyle.fromOffsetX ?? 0}
            min={-80}
            max={80}
            step={1}
            onChange={(fromOffsetX) => patch({ fromOffsetX })}
          />
          <NumberStepper
            label="From Y"
            suffix="px"
            value={value.fromOffsetY ?? mergedStyle.fromOffsetY ?? 0}
            min={-80}
            max={120}
            step={1}
            onChange={(fromOffsetY) => patch({ fromOffsetY })}
          />
        </div>
        <p className="text-[10px] text-stone-400">
          X: − left / + right · Y: − up / + down
        </p>
      </div>

      <div className="space-y-1.5 rounded border border-stone-100 bg-stone-50/80 p-2">
        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-700">
          <input
            type="checkbox"
            checked={value.showMeta !== false}
            onChange={(e) => patch({ showMeta: e.target.checked })}
            className="accent-maroon-700"
          />
          Show relationship, location &amp; date
        </label>
        {(value.showMeta !== false) && (
          <>
            <div className="flex flex-wrap gap-x-3 gap-y-1 pl-0.5">
              <label className="inline-flex items-center gap-1 text-[10px] text-stone-600">
                <input
                  type="checkbox"
                  checked={value.showRelationship !== false}
                  onChange={(e) =>
                    patch({ showRelationship: e.target.checked })
                  }
                  className="accent-maroon-700"
                />
                Relationship
              </label>
              <label className="inline-flex items-center gap-1 text-[10px] text-stone-600">
                <input
                  type="checkbox"
                  checked={value.showLocation !== false}
                  onChange={(e) => patch({ showLocation: e.target.checked })}
                  className="accent-maroon-700"
                />
                Location
              </label>
              <label className="inline-flex items-center gap-1 text-[10px] text-stone-600">
                <input
                  type="checkbox"
                  checked={value.showDate !== false}
                  onChange={(e) => patch({ showDate: e.target.checked })}
                  className="accent-maroon-700"
                />
                Date
              </label>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-0.5">
                <span className="text-[10px] text-stone-500">Meta layout</span>
                <select
                  value={value.metaLayout ?? mergedStyle.metaLayout ?? "inline"}
                  onChange={(e) =>
                    patch({
                      metaLayout: e.target.value as
                        | "inline"
                        | "stack"
                        | "beside",
                    })
                  }
                  className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
                >
                  <option value="inline">One line (compact)</option>
                  <option value="beside">Beside the name</option>
                  <option value="stack">Stacked rows</option>
                </select>
              </label>
              <NumberStepper
                label="Meta font"
                suffix="px"
                value={
                  value.metaFontSize ??
                  mergedStyle.metaFontSize ??
                  Math.max(
                    4,
                    Math.round(
                      (value.fontSize ?? mergedStyle.fontSize ?? 13) * 0.85 * 2
                    ) / 2
                  )
                }
                min={4}
                max={14}
                step={0.5}
                onChange={(metaFontSize) => patch({ metaFontSize })}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <NumberStepper
                label="Labels X"
                suffix="px"
                value={value.metaOffsetX ?? mergedStyle.metaOffsetX ?? 0}
                min={-80}
                max={80}
                step={1}
                onChange={(metaOffsetX) => patch({ metaOffsetX })}
              />
              <NumberStepper
                label="Labels Y"
                suffix="px"
                value={value.metaOffsetY ?? mergedStyle.metaOffsetY ?? 0}
                min={-80}
                max={120}
                step={1}
                onChange={(metaOffsetY) => patch({ metaOffsetY })}
              />
            </div>
          </>
        )}
      </div>

      <div className="space-y-1.5 rounded border border-stone-100 bg-stone-50/80 p-2">
        <p className="text-[11px] font-medium text-stone-700">
          Tribute message position
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          <NumberStepper
            label="Body font"
            suffix="px"
            value={value.fontSize ?? mergedStyle.fontSize ?? 13}
            min={4}
            max={18}
            step={0.5}
            onChange={(fontSize) => patch({ fontSize })}
          />
          <NumberStepper
            label="Body X"
            suffix="px"
            value={value.bodyOffsetX ?? mergedStyle.bodyOffsetX ?? 0}
            min={-80}
            max={80}
            step={1}
            onChange={(bodyOffsetX) => patch({ bodyOffsetX })}
          />
          <NumberStepper
            label="Body Y"
            suffix="px"
            value={value.bodyOffsetY ?? mergedStyle.bodyOffsetY ?? 0}
            min={-40}
            max={160}
            step={1}
            onChange={(bodyOffsetY) => patch({ bodyOffsetY })}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-stone-500">Columns</span>
            <select
              value={value.columns ?? mergedStyle.columns ?? 1}
              onChange={(e) =>
                patch({ columns: Number(e.target.value) as 1 | 2 | 3 })
              }
              className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
            >
              <option value={1}>1 column</option>
              <option value={2}>2 columns</option>
              <option value={3}>3 columns</option>
            </select>
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-stone-500">Pages</span>
            <select
              value={value.pageMode ?? mergedStyle.pageMode ?? "auto"}
              onChange={(e) => {
                const pageMode = e.target.value as "auto" | "one" | "two";
                patch({ pageMode });
                setPreviewPage(1);
              }}
              className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
            >
              <option value="auto">Auto (1 or 2)</option>
              <option value="one">Force 1 page</option>
              <option value="two">Force 2 pages</option>
            </select>
          </label>
        </div>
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
          <div className="absolute inset-0 box-border overflow-auto p-2.5">
            {isSharedLeaf ? (
              <div className="flex h-full flex-col gap-2">
                {leafTributes.map((t, i) => {
                  const tStyle = {
                    ...styleOnLeaf(t),
                    pageMode: "one" as const,
                  };
                  const part = splitTributeForBook(t, tStyle)[0];
                  return (
                    <div
                      key={t.tributeId}
                      className={
                        i > 0
                          ? "border-t border-stone-300/70 pt-2"
                          : undefined
                      }
                    >
                      <TributeCard
                        tribute={t}
                        bookMode
                        bookStyle={tStyle}
                        backgroundUrl={i === 0 ? leafBgUrl : null}
                        bookPart={{ part: 1, totalParts: 1 }}
                        contentOverride={part?.content}
                      />
                    </div>
                  );
                })}
              </div>
            ) : activePart && tribute ? (
              <TributeCard
                tribute={tribute}
                bookMode
                bookStyle={mergedStyle}
                backgroundUrl={leafBgUrl}
                bookPart={{
                  part: activePart.part,
                  totalParts: activePart.totalParts,
                }}
                contentOverride={activePart.content}
              />
            ) : (
              <p className="text-center text-xs text-stone-400">
                No tribute content to preview
              </p>
            )}
          </div>
        </div>
        {!isSharedLeaf && parts.length > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewPage(1)}
              className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                previewPage === 1
                  ? "border-maroon-600 bg-maroon-700 text-white"
                  : "border-stone-300 bg-white text-stone-700"
              }`}
            >
              Page 1
            </button>
            <button
              type="button"
              onClick={() => setPreviewPage(2)}
              className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                previewPage === 2
                  ? "border-maroon-600 bg-maroon-700 text-white"
                  : "border-stone-300 bg-white text-stone-700"
              }`}
            >
              Page 2
            </button>
          </div>
        )}
        <p className="text-center text-[10px] leading-snug text-stone-600">
          {isSharedLeaf
            ? "Same leaf as Kalvettu book view (shared page)"
            : parts.length <= 1
              ? "Fits on 1 page with these settings"
              : "Uses 2 pages — try a smaller font or more columns"}
        </p>
      </div>
    ) : null;

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-maroon-900">
          Layout {tribute ? "& view page" : ""}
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
            Open a tribute’s Page layout to see a live A5 preview
          </p>
        )}
      </div>

      {/* Preview first so it isn’t buried under long controls */}
      {previewPanel}

      {controls}
    </div>
  );
}
