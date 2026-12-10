"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEITY_ART_GALLERY,
  KALVETTU_FONT_OPTIONS,
  buildSectionDefaultCanvas,
  resolveKalvettuFontFamily,
  type KalvettuFontKey,
  type SectionPageStyle,
} from "@/lib/kalvettu-book-config";
import {
  KalvettuCoverCanvas,
  KalvettuCoverDesigner,
  resolveCoverImageSrc,
} from "@/components/KalvettuCoverDesigner";
import type { MediaItem } from "@/lib/types";

/**
 * Exact A5 page renderer for any formatted or freeform-canvas Kalvettu section.
 * Used identically in both the Admin live preview and the Book View / Print.
 */
export function KalvettuSectionPageView({
  heading,
  text,
  style,
  lang = "ta",
  coverTopUrl,
  coverBottomUrl,
  media,
  showHeading = true,
  fitFrame = false,
}: {
  heading: string;
  text: string;
  style?: SectionPageStyle;
  lang?: "ta" | "en";
  coverTopUrl?: string | null;
  coverBottomUrl?: string | null;
  media?: MediaItem[];
  /** Book View already draws the page title header; Admin preview shows it inside the A5 sheet. */
  showHeading?: boolean;
  /** When true, constrains strictly inside an A5 148/210 box (Admin preview & print). */
  fitFrame?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setScale(el.clientWidth / 360);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (style?.customCanvas?.useCustom) {
    return (
      <div
        className={
          fitFrame
            ? "mx-auto w-full"
            : "flex h-full w-full items-center justify-center"
        }
      >
        <KalvettuCoverCanvas
          design={style.customCanvas}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={media}
        />
      </div>
    );
  }

  const imgSrc = resolveCoverImageSrc(style?.imageRef, {
    coverTopUrl,
    coverBottomUrl,
    media,
  });
  const imgPos = style?.imagePosition ?? "top";
  const imgHeightPct = style?.imageHeightPct ?? 24;
  const baseFont = style?.fontSize ?? 13;
  const computedFont = Math.max(8, baseFont * scale);
  const textAlign = style?.align ?? "left";
  const color = style?.color ?? "#44403c";

  const imageBlock = imgSrc ? (
    <div
      className="my-2 flex shrink-0 items-center justify-center"
      style={{
        height: fitFrame ? `${imgHeightPct}%` : `${Math.round(imgHeightPct * 3.8)}px`,
        maxHeight: fitFrame ? `${imgHeightPct}%` : "12rem",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imgSrc}
        alt={heading}
        className="h-full max-w-full rounded object-contain"
      />
    </div>
  ) : null;

  const fontFamilyCss = resolveKalvettuFontFamily(style?.fontFamily);
  const textStyle: React.CSSProperties = {
    fontFamily: fontFamilyCss,
    fontSize: `${computedFont}px`,
    lineHeight: computedFont <= 11 ? 1.35 : 1.5,
    color,
    fontWeight: style?.bold ? 700 : 400,
    fontStyle: style?.italic ? "italic" : "normal",
    textAlign,
  };

  let bodyNode: React.ReactNode = null;
  if (imgPos === "middle" && text.trim() && imageBlock) {
    const paras = text.split(/\n\s*\n/);
    const mid = Math.max(1, Math.ceil(paras.length / 2));
    const topHalf = paras.slice(0, mid).join("\n\n");
    const bottomHalf = paras.slice(mid).join("\n\n");
    bodyNode = (
      <>
        <p className="whitespace-pre-wrap font-serif" style={textStyle} lang={lang}>
          {topHalf}
        </p>
        {imageBlock}
        {bottomHalf && (
          <p className="whitespace-pre-wrap font-serif" style={textStyle} lang={lang}>
            {bottomHalf}
          </p>
        )}
      </>
    );
  } else {
    bodyNode = (
      <>
        {imgPos === "top" && imageBlock}
        {text.trim() ? (
          <p className="whitespace-pre-wrap font-serif" style={textStyle} lang={lang}>
            {text}
          </p>
        ) : (
          <p className="text-center text-xs italic text-stone-400">
            No text yet — start typing to preview on the A5 page.
          </p>
        )}
        {imgPos === "bottom" && imageBlock}
      </>
    );
  }

  return (
    <div
      ref={stageRef}
      className={
        fitFrame
          ? "relative flex aspect-[148/210] w-full flex-col overflow-hidden rounded-lg border border-stone-300 bg-gradient-to-b from-[#fffdf8] to-[#faf5ea] p-4 shadow-sm"
          : "flex h-full w-full flex-col justify-start overflow-hidden px-1"
      }
    >
      {showHeading && (
        <p
          className="mb-2 shrink-0 border-b border-gold-300/60 pb-1 text-center font-serif font-semibold text-maroon-800"
          style={{ fontSize: `${Math.max(10, 14 * scale)}px` }}
          lang={lang}
        >
          {heading}
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden">
        {bodyNode}
      </div>
    </div>
  );
}

/**
 * Rich Admin Kalvettu section card:
 * - "Display in Kalvettu" checkbox
 * - Text editing + Font size, Bold, Italic, Color, Alignment
 * - Image picker (deity art, brass lamps, uploaded memorial photos) + position & size
 * - Live A5 page preview right beside the editor
 * - Optional Freeform A5 Canvas mode (drag & add multiple images / text blocks)
 */
export function KalvettuSectionEditor({
  title,
  pageHeading,
  subtitle,
  placeholder,
  value,
  style,
  visible,
  lang = "ta",
  coverTopUrl,
  coverBottomUrl,
  media,
  rows = 5,
  onToggleVisible,
  onChangeText,
  onChangeStyle,
  onUploadImage,
  onClear,
}: {
  title: string;
  pageHeading: string;
  subtitle: string;
  placeholder: string;
  value: string;
  style: SectionPageStyle;
  visible: boolean;
  lang?: "ta" | "en";
  coverTopUrl?: string | null;
  coverBottomUrl?: string | null;
  media: MediaItem[];
  rows?: number;
  onToggleVisible: (next: boolean) => void;
  onChangeText: (next: string) => void;
  onChangeStyle: (next: SectionPageStyle) => void;
  onUploadImage?: (file: File) => Promise<string | null>;
  onClear: () => void;
}) {
  const hasContent = Boolean(
    value.trim() || style.imageRef || style.customCanvas?.useCustom
  );
  const [expanded, setExpanded] = useState(hasContent);
  const [uploadingImg, setUploadingImg] = useState(false);

  async function handleSectionImageUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadImage) return;
    setUploadingImg(true);
    try {
      const ref = await onUploadImage(file);
      if (ref) {
        onChangeStyle({ ...style, imageRef: ref });
      }
    } finally {
      setUploadingImg(false);
    }
  }

  const isFreeform = Boolean(style.customCanvas?.useCustom);

  function openFreeformCanvas() {
    const existing = style.customCanvas;
    const design =
      existing && existing.elements.length > 0
        ? { ...existing, useCustom: true }
        : buildSectionDefaultCanvas({
            heading: pageHeading,
            text: value,
            style,
            lang,
          });
    onChangeStyle({ ...style, customCanvas: design });
    setExpanded(true);
  }

  return (
    <section
      className={`rounded-xl border p-4 transition ${
        visible
          ? "border-stone-200 bg-white"
          : "border-stone-200/80 bg-stone-50/80 opacity-80"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-cream-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-maroon-400">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => onToggleVisible(e.target.checked)}
                className="accent-maroon-700"
              />
              Display in Kalvettu
            </label>
            <h2 className="font-medium text-maroon-900">{title}</h2>
          </div>
          <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
          >
            {expanded ? "Hide editor" : hasContent ? "Edit & preview" : "+ Add / Edit"}
          </button>
          {hasContent && (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`Clear ${title} from this Kalvettu?`)) return;
                onClear();
                setExpanded(false);
              }}
              className="rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-stone-100 pt-3">
          {/* Mode bar: Quick Format vs Freeform Drag-and-Drop A5 Canvas */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (isFreeform && style.customCanvas) {
                    onChangeStyle({
                      ...style,
                      customCanvas: { ...style.customCanvas, useCustom: false },
                    });
                  }
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  !isFreeform
                    ? "bg-white text-maroon-900 shadow-sm"
                    : "text-stone-600 hover:text-maroon-800"
                }`}
              >
                Text, Format &amp; Preview
              </button>
              <button
                type="button"
                onClick={openFreeformCanvas}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  isFreeform
                    ? "bg-white text-maroon-900 shadow-sm"
                    : "text-stone-600 hover:text-maroon-800"
                }`}
              >
                Freeform A5 Canvas (drag images/text)
              </button>
            </div>
            <span className="text-[11px] text-stone-400">
              Fits strictly within 1 printed A5 page
            </span>
          </div>

          {isFreeform && style.customCanvas ? (
            <KalvettuCoverDesigner
              title={`${pageHeading} — Freeform A5 Canvas`}
              subtitle="Drag images and text anywhere on the A5 page, add multiple images or text blocks, and resize freely."
              design={style.customCanvas}
              defaultDesign={buildSectionDefaultCanvas({
                heading: pageHeading,
                text: value,
                style,
                lang,
              })}
              coverTopUrl={coverTopUrl}
              coverBottomUrl={coverBottomUrl}
              media={media}
              onUploadImage={onUploadImage}
              onChange={(nextDesign) =>
                onChangeStyle({ ...style, customCanvas: nextDesign })
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-[1fr_240px]">
              {/* Left: Editor + formatting + image controls */}
              <div className="space-y-3">
                <textarea
                  rows={rows}
                  value={value}
                  onChange={(e) => onChangeText(e.target.value)}
                  placeholder={placeholder}
                  className="w-full rounded-lg border border-stone-300 bg-cream-50/40 px-3 py-2 text-sm leading-relaxed text-stone-800 placeholder:text-stone-400 focus:border-maroon-500 focus:outline-none"
                />

                {/* Formatting toolbar */}
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-cream-50/50 p-2.5 text-xs">
                  <select
                    value={style.fontFamily ?? "serif"}
                    onChange={(e) =>
                      onChangeStyle({
                        ...style,
                        fontFamily: e.target.value as KalvettuFontKey,
                      })
                    }
                    aria-label="Font family"
                    className="max-w-[190px] rounded border border-stone-300 bg-white px-2 py-1 text-xs text-stone-800"
                  >
                    {(["Default", "Tamil", "English"] as const).map((grp) => (
                      <optgroup key={grp} label={`${grp} fonts`}>
                        {KALVETTU_FONT_OPTIONS.filter(
                          (f) => f.group === grp
                        ).map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>

                  <label className="flex items-center gap-1.5">
                    <span className="text-[11px] text-stone-600">
                      Font ({style.fontSize ?? 13}px)
                    </span>
                    <input
                      type="range"
                      min={8.5}
                      max={22}
                      step={0.5}
                      value={style.fontSize ?? 13}
                      onChange={(e) =>
                        onChangeStyle({
                          ...style,
                          fontSize: Number(e.target.value),
                        })
                      }
                      className="w-24"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      onChangeStyle({ ...style, bold: !style.bold })
                    }
                    className={`rounded border px-2 py-0.5 font-bold ${
                      style.bold
                        ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                        : "border-stone-300 bg-white text-stone-700"
                    }`}
                    title="Bold"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStyle({ ...style, italic: !style.italic })
                    }
                    className={`rounded border px-2 py-0.5 italic ${
                      style.italic
                        ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                        : "border-stone-300 bg-white text-stone-700"
                    }`}
                    title="Italic"
                  >
                    I
                  </button>

                  <label className="flex items-center gap-1" title="Text color">
                    <span className="text-[11px] text-stone-600">Color</span>
                    <input
                      type="color"
                      value={style.color ?? "#44403c"}
                      onChange={(e) =>
                        onChangeStyle({ ...style, color: e.target.value })
                      }
                      className="h-6 w-7 cursor-pointer rounded border border-stone-300"
                    />
                  </label>

                  <div className="inline-flex overflow-hidden rounded border border-stone-300 bg-white">
                    {(["left", "center", "right"] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => onChangeStyle({ ...style, align: a })}
                        className={`px-2 py-0.5 capitalize ${
                          (style.align ?? "left") === a
                            ? "bg-maroon-50 font-medium text-maroon-900"
                            : "text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Image picker & positioning */}
                <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-stone-700">
                      Section image (optional)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-stone-500">
                        Position:
                      </span>
                      {(["top", "middle", "bottom"] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() =>
                            onChangeStyle({ ...style, imagePosition: pos })
                          }
                          className={`rounded border px-2 py-0.5 capitalize ${
                            (style.imagePosition ?? "top") === pos
                              ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                              : "border-stone-300 text-stone-600"
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={style.imageRef ?? ""}
                      onChange={(e) =>
                        onChangeStyle({ ...style, imageRef: e.target.value })
                      }
                      className="min-w-[160px] flex-1 rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">No image</option>
                      <option value="lamp">Brass Kuthu Vilakku Lamp</option>
                      <optgroup label="Devotional Deity Art">
                        {DEITY_ART_GALLERY.map((art) => (
                          <option key={art.id} value={art.src}>
                            {art.tamilLabel} — {art.label}
                          </option>
                        ))}
                      </optgroup>
                      {media.length > 0 && (
                        <optgroup label="Uploaded Memorial Photos">
                          {media.map((m, idx) => (
                            <option key={m.mediaId} value={`media:${m.mediaId}`}>
                              {m.caption?.trim() || `Photo ${idx + 1}`}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>

                    {onUploadImage && (
                      <label className="cursor-pointer rounded border border-maroon-300 bg-maroon-50 px-2.5 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100">
                        {uploadingImg ? "Uploading…" : "↑ Upload image"}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingImg}
                          onChange={(e) => void handleSectionImageUpload(e)}
                          className="hidden"
                        />
                      </label>
                    )}

                    {style.imageRef && (
                      <label className="flex items-center gap-1.5">
                        <span className="text-[11px] text-stone-500">
                          Size ({style.imageHeightPct ?? 24}%)
                        </span>
                        <input
                          type="range"
                          min={10}
                          max={52}
                          value={style.imageHeightPct ?? 24}
                          onChange={(e) =>
                            onChangeStyle({
                              ...style,
                              imageHeightPct: Number(e.target.value),
                            })
                          }
                          className="w-20"
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Live A5 Preview */}
              <div className="space-y-1">
                <p className="text-center text-[11px] font-medium text-stone-500">
                  Live A5 Page Preview
                </p>
                <div className="mx-auto max-w-[240px]">
                  <KalvettuSectionPageView
                    heading={pageHeading}
                    text={value}
                    style={style}
                    lang={lang}
                    coverTopUrl={coverTopUrl}
                    coverBottomUrl={coverBottomUrl}
                    media={media}
                    showHeading
                    fitFrame
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
