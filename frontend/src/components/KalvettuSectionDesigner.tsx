"use client";

import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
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

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function plainTextToHtml(text: string): string {
  if (!text.trim()) return "";
  return text
    .split(/\n/)
    .map((line) => (line.length > 0 ? `<div>${escapeHtml(line)}</div>` : "<div><br></div>"))
    .join("");
}

function sanitizeSectionHtml(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined") return html;
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "div",
      "span",
      "br",
      "b",
      "strong",
      "i",
      "em",
      "u",
      "font",
      "h1",
      "h2",
      "h3",
      "blockquote",
      "ul",
      "ol",
      "li",
    ],
    ALLOWED_ATTR: ["style", "color", "face", "size", "align", "lang"],
  });
}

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
  const effectiveHeading =
    style?.headingText !== undefined ? style.headingText : heading;
  const shouldShowHeading =
    showHeading &&
    style?.showHeading !== false &&
    Boolean(effectiveHeading.trim());

  const fullPageImageOnly =
    Boolean(imgSrc) &&
    imgHeightPct >= 95 &&
    !text.trim() &&
    !style?.richHtml?.trim();

  const imageBlock = imgSrc ? (
    <div
      className={
        fullPageImageOnly
          ? "flex h-full w-full flex-1 items-center justify-center"
          : "my-1.5 flex w-full shrink-0 items-center justify-center"
      }
      style={fullPageImageOnly ? undefined : { height: `${imgHeightPct}%` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imgSrc}
        alt={effectiveHeading || heading}
        className="h-full max-h-full max-w-full rounded object-contain"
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

  const hasRich = Boolean(style?.richHtml?.trim());
  const richContentNode = hasRich ? (
    <div
      className="break-words [&_div]:min-h-[1em] [&_p]:mb-1.5"
      style={textStyle}
      lang={lang}
      dangerouslySetInnerHTML={{
        __html: sanitizeSectionHtml(style!.richHtml!),
      }}
    />
  ) : null;

  let bodyNode: React.ReactNode = null;
  if (hasRich) {
    bodyNode = (
      <>
        {imgPos === "top" && imageBlock}
        {richContentNode}
        {(imgPos === "bottom" || imgPos === "middle") && imageBlock}
      </>
    );
  } else if (imgPos === "middle" && text.trim() && imageBlock) {
    const paras = text.split(/\n\s*\n/);
    const mid = Math.max(1, Math.ceil(paras.length / 2));
    const topHalf = paras.slice(0, mid).join("\n\n");
    const bottomHalf = paras.slice(mid).join("\n\n");
    bodyNode = (
      <>
        <p className="whitespace-pre-wrap" style={textStyle} lang={lang}>
          {topHalf}
        </p>
        {imageBlock}
        {bottomHalf && (
          <p className="whitespace-pre-wrap" style={textStyle} lang={lang}>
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
          <p className="whitespace-pre-wrap" style={textStyle} lang={lang}>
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
          ? `relative flex aspect-[148/210] w-full flex-col overflow-hidden rounded-lg border border-stone-300 bg-gradient-to-b from-[#fffdf8] to-[#faf5ea] shadow-sm ${
              fullPageImageOnly && !shouldShowHeading ? "p-1" : "p-4"
            }`
          : "flex h-full w-full flex-1 flex-col justify-start overflow-hidden px-1"
      }
    >
      {shouldShowHeading && (
        <p
          className="mb-2 shrink-0 border-b border-gold-300/60 pb-1 text-center font-serif font-semibold text-maroon-800"
          style={{
            fontFamily: fontFamilyCss,
            fontSize: `${Math.max(10, 14 * scale)}px`,
          }}
          lang={lang}
        >
          {effectiveHeading}
        </p>
      )}
      <div className="flex h-full min-h-0 flex-1 flex-col justify-center overflow-hidden">
        {fullPageImageOnly ? imageBlock : bodyNode}
      </div>
    </div>
  );
}

/**
 * Rich Admin Kalvettu section card:
 * - "Display in Kalvettu" checkbox
 * - Selection-based rich text formatting (format different paragraphs/words with different fonts, sizes, bold, italic, underline, colors & alignments)
 * - Image picker + direct Upload from device + position & size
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
  readOnlyText = false,
  readOnlyNote,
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
  readOnlyText?: boolean;
  readOnlyNote?: string;
}) {
  const hasContent = Boolean(
    value.trim() ||
      style.richHtml?.trim() ||
      style.imageRef ||
      style.customCanvas?.useCustom
  );
  const [expanded, setExpanded] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [selectionColor, setSelectionColor] = useState("#6b1d2f");

  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastSyncedHtmlRef = useRef<string>("");

  const isFreeform = Boolean(style.customCanvas?.useCustom);

  // Sync external value / richHtml into contentEditable when opened or changed externally.
  useEffect(() => {
    if (!expanded || isFreeform) return;
    const el = editorRef.current;
    if (!el) return;
    const desired = style.richHtml ?? plainTextToHtml(value);
    if (el.innerHTML !== desired && lastSyncedHtmlRef.current !== desired) {
      el.innerHTML = desired;
      lastSyncedHtmlRef.current = desired;
    }
  }, [expanded, isFreeform, style.richHtml, value]);

  function saveSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSelection(): boolean {
    const el = editorRef.current;
    if (!el) return false;
    el.focus();
    const sel = window.getSelection();
    if (!sel || !savedRangeRef.current) return false;
    sel.removeAllRanges();
    sel.addRange(savedRangeRef.current);
    return !savedRangeRef.current.collapsed;
  }

  function syncFromEditor() {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    const plain = el.innerText.replace(/\r\n/g, "\n");
    lastSyncedHtmlRef.current = html;
    onChangeText(plain);
    onChangeStyle({ ...style, richHtml: html });
  }

  function execFormat(command: string, val?: string) {
    restoreSelection();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(command, false, val);
    saveSelection();
    syncFromEditor();
  }

  function applyInlineSpanStyle(cssProp: "fontSize" | "fontFamily", cssVal: string) {
    const hasSel = restoreSelection();
    const sel = window.getSelection();
    if (!hasSel || !sel || sel.rangeCount === 0) {
      return false;
    }
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) {
      return false;
    }
    const span = document.createElement("span");
    span.style[cssProp] = cssVal;
    try {
      span.appendChild(range.extractContents());
      range.insertNode(span);
      // Keep selection around newly formatted text
      const nextRange = document.createRange();
      nextRange.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
      syncFromEditor();
      return true;
    } catch {
      return false;
    }
  }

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

  function openFreeformCanvas() {
    const existing = style.customCanvas;
    const effectiveHeading =
      style.headingText !== undefined ? style.headingText : pageHeading;
    const design =
      existing && existing.elements.length > 0
        ? { ...existing, useCustom: true }
        : buildSectionDefaultCanvas({
            heading: effectiveHeading,
            text: value,
            style,
            lang,
          });
    onChangeStyle({ ...style, customCanvas: design });
    setExpanded(true);
  }

  const minEditorHeight = `${Math.max(7, rows * 1.5)}rem`;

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
                lastSyncedHtmlRef.current = "";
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
          {/* Mode bar: Rich Text & Live Preview vs Freeform Drag-and-Drop A5 Canvas */}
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
              Select any words or paragraph to format individually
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
              {/* Left: Editable Heading + Selection-based Rich Editor + Toolbar + Image Controls */}
              <div className="space-y-2.5">
                {/* Editable page heading (pre-filled from default, can be customized or hidden) */}
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-stone-700">
                    <input
                      type="checkbox"
                      checked={style.showHeading !== false}
                      onChange={(e) =>
                        onChangeStyle({
                          ...style,
                          showHeading: e.target.checked,
                        })
                      }
                      className="accent-maroon-700"
                    />
                    Heading:
                  </label>
                  <input
                    type="text"
                    value={
                      style.headingText !== undefined
                        ? style.headingText
                        : pageHeading
                    }
                    disabled={style.showHeading === false}
                    onChange={(e) =>
                      onChangeStyle({ ...style, headingText: e.target.value })
                    }
                    placeholder={pageHeading}
                    className="min-w-[140px] flex-1 rounded border border-stone-300 px-2 py-1 text-xs text-maroon-900 disabled:bg-stone-100 disabled:text-stone-400"
                  />
                  {style.headingText !== undefined &&
                    style.headingText !== pageHeading && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeStyle({ ...style, headingText: undefined })
                        }
                        className="text-[11px] text-stone-500 underline hover:text-maroon-800"
                      >
                        Reset
                      </button>
                    )}
                </div>

                {/* Selection formatting toolbar */}
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-stone-200 bg-cream-50/70 p-2 text-xs">
                  {/* Bold / Italic / Underline on selected text */}
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execFormat("bold")}
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 font-bold text-stone-800 hover:bg-maroon-50"
                    title="Bold selected text"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execFormat("italic")}
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 italic text-stone-800 hover:bg-maroon-50"
                    title="Italic selected text"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => execFormat("underline")}
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 underline text-stone-800 hover:bg-maroon-50"
                    title="Underline selected text"
                  >
                    U
                  </button>

                  {/* Paragraph alignment (applies to selected paragraph!) */}
                  <div className="inline-flex overflow-hidden rounded border border-stone-300 bg-white">
                    {(
                      [
                        { cmd: "justifyLeft", label: "Left" },
                        { cmd: "justifyCenter", label: "Center" },
                        { cmd: "justifyRight", label: "Right" },
                      ] as const
                    ).map((a) => (
                      <button
                        key={a.cmd}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => execFormat(a.cmd)}
                        className="px-2 py-0.5 text-stone-700 hover:bg-maroon-50 hover:text-maroon-900"
                        title={`Align selected paragraph ${a.label.toLowerCase()}`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>

                  {/* Selection font size */}
                  <select
                    defaultValue=""
                    aria-label="Selected text size"
                    onChange={(e) => {
                      const em = e.target.value;
                      e.target.value = "";
                      if (!em) return;
                      applyInlineSpanStyle("fontSize", em);
                    }}
                    className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs text-stone-700"
                    title="Resize selected text"
                  >
                    <option value="">Size…</option>
                    <option value="0.82em">Small</option>
                    <option value="1em">Normal</option>
                    <option value="1.2em">Medium</option>
                    <option value="1.45em">Large</option>
                    <option value="1.75em">Heading</option>
                  </select>

                  {/* Selection font family (or page default if nothing selected) */}
                  <select
                    value={style.fontFamily ?? "serif"}
                    onChange={(e) => {
                      const nextKey = e.target.value as KalvettuFontKey;
                      const appliedToSelection = applyInlineSpanStyle(
                        "fontFamily",
                        resolveKalvettuFontFamily(nextKey)
                      );
                      if (!appliedToSelection) {
                        onChangeStyle({ ...style, fontFamily: nextKey });
                      }
                    }}
                    aria-label="Font family"
                    title="Apply font to selected text (or whole page if nothing selected)"
                    className="max-w-[165px] rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs text-stone-800"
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

                  {/* Selection text color */}
                  <label
                    className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-1.5 py-0.5"
                    title="Color selected text"
                  >
                    <span className="text-[11px] text-stone-600">Color</span>
                    <input
                      type="color"
                      value={selectionColor}
                      onChange={(e) => {
                        setSelectionColor(e.target.value);
                        execFormat("foreColor", e.target.value);
                      }}
                      className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>

                  {/* Base page font size */}
                  <label
                    className="ml-auto flex items-center gap-1 text-[11px] text-stone-500"
                    title="Base page font size"
                  >
                    <span>Base ({style.fontSize ?? 13}px)</span>
                    <input
                      type="range"
                      min={8.5}
                      max={20}
                      step={0.5}
                      value={style.fontSize ?? 13}
                      onChange={(e) =>
                        onChangeStyle({
                          ...style,
                          fontSize: Number(e.target.value),
                        })
                      }
                      className="w-16"
                    />
                  </label>
                </div>

                {/* ContentEditable Rich Text Area (or read-only preview when edited elsewhere) */}
                {readOnlyText ? (
                  <div className="space-y-1.5">
                    {readOnlyNote && (
                      <p className="rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-900">
                        {readOnlyNote}
                      </p>
                    )}
                    <div
                      style={{
                        minHeight: "5rem",
                        fontFamily: resolveKalvettuFontFamily(style.fontFamily),
                      }}
                      className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm leading-relaxed text-stone-700"
                    >
                      {value.trim() ? (
                        value
                      ) : (
                        <span className="italic text-stone-400">
                          No biography written yet. Add it in Edit Memorial.
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <div
                      ref={editorRef}
                      contentEditable
                      suppressContentEditableWarning
                      lang={lang}
                      onInput={syncFromEditor}
                      onKeyUp={saveSelection}
                      onMouseUp={saveSelection}
                      onBlur={saveSelection}
                      style={{
                        minHeight: minEditorHeight,
                        fontFamily: resolveKalvettuFontFamily(style.fontFamily),
                      }}
                      className="w-full rounded-lg border border-stone-300 bg-cream-50/40 px-3 py-2 text-sm leading-relaxed text-stone-800 focus:border-maroon-500 focus:outline-none [&_div]:min-h-[1.25em]"
                    />
                    {!value.trim() && !style.richHtml?.trim() && (
                      <span className="pointer-events-none absolute left-3 top-2 text-sm text-stone-400">
                        {placeholder}
                      </span>
                    )}
                  </div>
                )}

                {/* Image picker, direct upload & positioning */}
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
                      className="min-w-0 max-w-full flex-1 truncate rounded border border-stone-300 bg-white px-2 py-1 text-xs"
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
                          {media.map((m, idx) => {
                            const raw = (m.caption?.trim() || `Photo ${idx + 1}`).replace(/^\[kalvettu-book\]\s*/i, "");
                            const short = raw.length > 34 ? `${raw.slice(0, 32)}…` : raw;
                            return (
                              <option key={m.mediaId} value={`media:${m.mediaId}`}>
                                {short}
                              </option>
                            );
                          })}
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
                          Height ({style.imageHeightPct ?? 24}%)
                        </span>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          value={style.imageHeightPct ?? 24}
                          onChange={(e) =>
                            onChangeStyle({
                              ...style,
                              imageHeightPct: Number(e.target.value),
                            })
                          }
                          className="w-24"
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
