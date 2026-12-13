"use client";

import { useMemo, useState } from "react";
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
}) {
  const [showPreview, setShowPreview] = useState(Boolean(tribute));
  const [previewPage, setPreviewPage] = useState<1 | 2>(1);
  const photos = media.filter((m) => m.mediaType === "photo");

  const mergedStyle: TributeBookPageStyle = useMemo(
    () => ({ ...(baseStyle ?? {}), ...value }),
    [baseStyle, value]
  );

  const parts = useMemo(
    () => (tribute ? splitTributeForBook(tribute, mergedStyle) : []),
    [tribute, mergedStyle]
  );

  const activePart = parts.find((p) => p.part === previewPage) ?? parts[0];
  const bgUrl = mergedStyle.backgroundImageRef
    ? resolveCoverImageSrc(mergedStyle.backgroundImageRef, { media })
    : null;

  function patch(partial: Partial<TributeBookPageStyle>) {
    onChange({ ...value, ...partial });
  }

  const controls = (
    <div className="space-y-2">
      <label className="block">
        <span className="text-[10px] font-medium text-stone-600">
          From (shown on the book page)
        </span>
        <input
          type="text"
          value={value.fromName ?? ""}
          onChange={(e) => patch({ fromName: e.target.value || undefined })}
          placeholder={defaultFromName || "e.g. Family / Cousin Anbu"}
          className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1.5 text-xs"
        />
      </label>

      <label className="inline-flex items-center gap-1.5 text-[11px] text-stone-700">
        <input
          type="checkbox"
          checked={value.showMeta !== false}
          onChange={(e) => patch({ showMeta: e.target.checked })}
          className="accent-maroon-700"
        />
        Show relationship, location &amp; date
      </label>

      <div className="grid gap-2 sm:grid-cols-3">
        <NumberStepper
          label="Font size"
          suffix="px"
          value={value.fontSize ?? mergedStyle.fontSize ?? 13}
          min={4}
          max={18}
          step={0.5}
          onChange={(fontSize) => patch({ fontSize })}
        />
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
                value={value.backgroundFit ?? mergedStyle.backgroundFit ?? "cover"}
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

  if (!tribute) {
    return (
      <div className="rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
        {controls}
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-maroon-900">
          Layout &amp; live preview
        </p>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="rounded border border-maroon-300 bg-maroon-50 px-2.5 py-1 text-[11px] font-medium text-maroon-800 hover:bg-maroon-100"
        >
          {showPreview ? "Hide preview" : "Show preview"}
        </button>
      </div>

      <div
        className={
          showPreview
            ? "grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(160px,220px)]"
            : ""
        }
      >
        {controls}

        {showPreview && (
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="kalvettu-page-frame kalvettu-page-frame--classic relative w-full max-w-[220px] overflow-hidden rounded-lg bg-gradient-to-b from-[#fffdf8] to-[#faf5ea] shadow-sm"
              style={{ aspectRatio: "148 / 210" }}
            >
              <div className="absolute inset-0 overflow-hidden p-2.5">
                {activePart && (
                  <TributeCard
                    tribute={tribute}
                    bookMode
                    bookStyle={mergedStyle}
                    backgroundUrl={bgUrl}
                    bookPart={{
                      part: activePart.part,
                      totalParts: activePart.totalParts,
                    }}
                    contentOverride={activePart.content}
                  />
                )}
              </div>
            </div>
            <p className="text-[10px] text-stone-500">A5 page preview</p>
            {parts.length > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={previewPage === 1}
                  onClick={() => setPreviewPage(1)}
                  className="rounded border border-stone-300 px-2 py-0.5 text-[10px] disabled:opacity-40"
                >
                  Page 1
                </button>
                <button
                  type="button"
                  disabled={previewPage === 2}
                  onClick={() => setPreviewPage(2)}
                  className="rounded border border-stone-300 px-2 py-0.5 text-[10px] disabled:opacity-40"
                >
                  Page 2
                </button>
              </div>
            )}
            <p className="text-center text-[10px] leading-snug text-stone-500">
              {parts.length === 1
                ? "Fits on 1 page with these settings"
                : "Uses 2 pages — try a smaller font or more columns"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
