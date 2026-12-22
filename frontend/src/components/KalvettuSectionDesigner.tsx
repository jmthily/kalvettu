"use client";

import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import {
  DEITY_ART_GALLERY,
  KALVETTU_FONT_OPTIONS,
  KALVETTU_PAGE_FRAME_OPTIONS,
  ORNATE_PARCHMENT_NEUTRAL,
  PARCHMENT_FRAME_GALLERY,
  PARCHMENT_LAYOUT,
  buildSectionDefaultCanvas,
  resolveKalvettuFontFamily,
  type DeityOverlayPlacement,
  type KalvettuFontKey,
  type KalvettuPageFrameId,
  SECTION_CONTENT_MODE_OPTIONS,
  type SectionLayoutMode,
  type SectionPageStyle,
  sectionCanvasShouldRender,
} from "@/lib/kalvettu-book-config";
import {
  KalvettuCoverCanvas,
  KalvettuCoverDesigner,
  resolveCoverImageSrc,
} from "@/components/KalvettuCoverDesigner";
import { NumberStepper } from "@/components/NumberStepper";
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
      "img",
    ],
    ALLOWED_ATTR: [
      "style",
      "color",
      "face",
      "size",
      "align",
      "lang",
      "src",
      "alt",
      "width",
      "height",
      "class",
      "data-media-ref",
    ],
  });
}

/** Resolve `data-media-ref="media:<id>"` (and bare `media:` src) to live URLs for display. */
function resolveSectionRichHtml(
  html: string,
  media?: MediaItem[]
): string {
  if (!html || typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("img").forEach((img) => {
    const ref =
      img.getAttribute("data-media-ref") ||
      (img.getAttribute("src")?.startsWith("media:")
        ? img.getAttribute("src")
        : null);
    if (!ref?.startsWith("media:")) return;
    const id = ref.slice("media:".length);
    const url = media?.find((m) => m.mediaId === id)?.fileUrl;
    if (url) {
      img.setAttribute("src", url);
      img.setAttribute("data-media-ref", ref);
    }
  });
  return doc.body.innerHTML;
}

const INLINE_IMAGE_SIZES = [
  { value: "sm", label: "Small", widthPx: 72 },
  { value: "md", label: "Medium", widthPx: 120 },
  { value: "lg", label: "Large", widthPx: 180 },
] as const;

/** Clear presets for the optional page picture (not full-page mode). */
const PAGE_IMAGE_SIZE_PRESETS = [
  { label: "Small", pct: 18, hint: "Banner above the heading" },
  { label: "Medium", pct: 28, hint: "Comfortable photo strip" },
  { label: "Large", pct: 40, hint: "Prominent picture" },
  { label: "Half page", pct: 50, hint: "About half the leaf" },
] as const;

type InlineImageSize = (typeof INLINE_IMAGE_SIZES)[number]["value"];
type InlineImageAlign = "left" | "right" | "inline";

/** Resolve stored layout for rendering (default / headingOnImage → flow layout). */
function resolveRenderLayoutMode(
  mode: SectionLayoutMode | undefined,
  hasPageImage: boolean
): "text" | "image" | "combination" {
  if (mode === "image") return "image";
  if (mode === "text") return "text";
  if (mode === "headingOnImage") return "combination";
  if (mode === "parchment") return "combination";
  if (mode === "default") return hasPageImage ? "combination" : "text";
  return "combination";
}

function isParchmentLayout(style?: SectionPageStyle): boolean {
  return (
    style?.layoutMode === "parchment" || Boolean(style?.pageTemplateRef)
  );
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
  pageFrame = "classic",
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
  /** Ornamental A5 frame (book-wide default or per-section override). */
  pageFrame?: KalvettuPageFrameId;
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

  if (sectionCanvasShouldRender(style) && style?.customCanvas) {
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

  const resolveOpts = {
    coverTopUrl,
    coverBottomUrl,
    media,
  };
  const baseFont = style?.fontSize ?? 13;
  const computedFont = Math.max(4, baseFont * scale);
  const textAlign = style?.align ?? "left";
  const color = style?.color ?? "#44403c";
  const effectiveHeading =
    style?.headingText !== undefined ? style.headingText : heading;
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
  const hasRichEarly = Boolean(style?.richHtml?.trim());
  const hasTextEarly = Boolean(text.trim() || style?.richHtml?.trim());

  // —— Ornate parchment: neutral frame + optional deity + banner title + body ——
  if (isParchmentLayout(style)) {
    const templateRef =
      style?.pageTemplateRef || ORNATE_PARCHMENT_NEUTRAL;
    const templateSrc = resolveCoverImageSrc(templateRef, resolveOpts);
    const frameMeta = PARCHMENT_FRAME_GALLERY.find(
      (f) => f.src === templateRef
    );
    const isNeutral = frameMeta?.neutral !== false;
    const deitySrc =
      isNeutral && style?.deityOverlayRef
        ? resolveCoverImageSrc(style.deityOverlayRef, resolveOpts)
        : null;
    const placement: DeityOverlayPlacement =
      style?.deityOverlayPlacement ?? "belowBanner";
    const deityDefaults =
      placement === "aboveBanner"
        ? PARCHMENT_LAYOUT.deityAbove
        : PARCHMENT_LAYOUT.deityBelow;
    const deityTop =
      style?.deityOverlayTopPct ?? deityDefaults.topPct;
    const deityWidth =
      style?.deityOverlayWidthPct ?? deityDefaults.widthPct;
    const bannerTop = Math.max(
      4,
      Math.min(
        28,
        style?.headingOnImageTopPct ?? PARCHMENT_LAYOUT.bannerTopPct
      )
    );
    const contentTop = !deitySrc
      ? PARCHMENT_LAYOUT.content.topPctNoDeity
      : placement === "aboveBanner"
        ? PARCHMENT_LAYOUT.content.topPctAboveBanner
        : PARCHMENT_LAYOUT.content.topPctBelowBanner;
    const showBannerHeading =
      showHeading &&
      style?.showHeading !== false &&
      isNeutral &&
      Boolean(effectiveHeading.trim());
    // Parchment art already includes its own border — skip ornamental chrome.
    const frameClass = "";

    const parchmentBody =
      hasRichEarly && style?.richHtml ? (
        <div
          className="break-words [&_div]:min-h-[1em] [&_p]:mb-1.5 [&_img]:max-w-full"
          style={textStyle}
          lang={lang}
          dangerouslySetInnerHTML={{
            __html: sanitizeSectionHtml(
              resolveSectionRichHtml(style.richHtml, media)
            ),
          }}
        />
      ) : text.trim() ? (
        <p className="whitespace-pre-wrap" style={textStyle} lang={lang}>
          {text}
        </p>
      ) : (
        <p className="text-center text-xs italic text-stone-400">
          No text yet — start typing to preview on the A5 page.
        </p>
      );

    return (
      <div
        ref={stageRef}
        className={
          fitFrame
            ? `relative flex aspect-[148/210] w-full flex-col overflow-hidden rounded-lg ${frameClass}`
            : "relative flex h-full w-full min-h-0 flex-1 flex-col overflow-hidden"
        }
      >
        {templateSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={templateSrc}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
        {deitySrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={deitySrc}
            alt=""
            aria-hidden
            className="pointer-events-none absolute left-1/2 z-[1] -translate-x-1/2 object-contain drop-shadow"
            style={{
              top: `${deityTop}%`,
              width: `${deityWidth}%`,
              maxHeight: placement === "aboveBanner" ? "9%" : "24%",
            }}
          />
        )}
        {showBannerHeading && (
          <p
            className="pointer-events-none absolute left-1/2 z-[2] w-[72%] -translate-x-1/2 -translate-y-1/2 text-center font-serif font-semibold leading-snug"
            style={{
              top: `${bannerTop}%`,
              fontFamily: fontFamilyCss,
              fontSize: `${Math.max(10, 13 * scale)}px`,
              color: "#fff8e7",
              textShadow:
                "0 1px 2px rgba(60, 16, 24, 0.85), 0 0 1px rgba(60, 16, 24, 0.9)",
            }}
            lang={lang}
          >
            {effectiveHeading}
          </p>
        )}
        {hasTextEarly && (
          <div
            className="absolute z-[2] overflow-hidden"
            style={{
              top: `${contentTop}%`,
              bottom: `${PARCHMENT_LAYOUT.content.bottomPct}%`,
              left: `${PARCHMENT_LAYOUT.content.sidePct}%`,
              right: `${PARCHMENT_LAYOUT.content.sidePct}%`,
            }}
          >
            {parchmentBody}
          </div>
        )}
      </div>
    );
  }

  const storedLayout = style?.layoutMode ?? "combination";
  const provisionalImg =
    storedLayout === "text"
      ? null
      : resolveCoverImageSrc(style?.imageRef, resolveOpts);
  const layoutMode = resolveRenderLayoutMode(
    storedLayout,
    Boolean(provisionalImg)
  );
  const imgSrc = layoutMode === "text" ? null : provisionalImg;
  const headingOnImage =
    Boolean(imgSrc) &&
    (storedLayout === "headingOnImage" || Boolean(style?.headingOnImage));
  const imgPos = headingOnImage ? "top" : (style?.imagePosition ?? "top");
  const imgHeightPct = Math.max(
    5,
    Math.min(
      100,
      headingOnImage
        ? (style?.imageHeightPct ?? 50)
        : (style?.imageHeightPct ?? 24)
    )
  );
  // Full-page image defaults to fill the leaf; other layouts keep the whole picture.
  const imgFit =
    style?.imageFit === "cover" ||
    (style?.imageFit !== "contain" &&
      (style?.layoutMode === "image" || layoutMode === "image"))
      ? "cover"
      : "contain";
  const headingOnImageTopPct = Math.max(
    2,
    Math.min(40, style?.headingOnImageTopPct ?? 9)
  );
  const shouldShowHeading =
    showHeading &&
    style?.showHeading !== false &&
    Boolean(effectiveHeading.trim()) &&
    layoutMode !== "image" &&
    !headingOnImage;
  const shouldShowHeadingOnImage =
    showHeading &&
    style?.showHeading !== false &&
    Boolean(effectiveHeading.trim()) &&
    headingOnImage;

  const hasTextContent =
    layoutMode !== "image" &&
    Boolean(text.trim() || style?.richHtml?.trim());
  // Full-frame image mode, or near-full height with no text.
  const fullPageImageOnly =
    Boolean(imgSrc) &&
    !headingOnImage &&
    (layoutMode === "image" || (imgHeightPct >= 90 && !hasTextContent));

  // A5 height at the current stage scale (width base 360 → height 360 * 210/148).
  const a5HeightPx = Math.round(360 * (210 / 148) * scale);
  const imageBoxHeightPx = Math.max(
    40,
    Math.round(a5HeightPx * (imgHeightPct / 100))
  );

  const sideImage =
    imgSrc && (imgPos === "left" || imgPos === "right") ? (
      <div
        className="flex shrink-0 items-start justify-center overflow-hidden"
        style={{
          width: "38%",
          maxHeight: Math.round(a5HeightPx * 0.72),
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={effectiveHeading || heading}
          className={`max-h-full max-w-full rounded ${
            imgFit === "cover" ? "h-full w-full object-cover" : "object-contain"
          }`}
        />
      </div>
    ) : null;

  const imageBlock =
    imgSrc && imgPos !== "left" && imgPos !== "right" ? (
      <div
        className={
          fullPageImageOnly
            ? "relative flex h-full w-full min-h-0 flex-1 items-center justify-center"
            : "relative mb-2 flex w-full shrink-0 items-center justify-center overflow-hidden"
        }
        style={
          fullPageImageOnly
            ? undefined
            : {
                height: imageBoxHeightPx,
                maxHeight: imageBoxHeightPx,
              }
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={effectiveHeading || heading}
          className={`${fullPageImageOnly ? "" : "rounded"} ${
            imgFit === "cover"
              ? "h-full w-full object-cover"
              : "h-full max-h-full w-full max-w-full object-contain"
          }`}
        />
        {shouldShowHeadingOnImage && (
          <p
            className="pointer-events-none absolute left-1/2 z-[1] w-[78%] -translate-x-1/2 text-center font-serif font-semibold leading-snug"
            style={{
              top: `${headingOnImageTopPct}%`,
              fontFamily: resolveKalvettuFontFamily(style?.fontFamily),
              fontSize: `${Math.max(11, 15 * scale)}px`,
              color: "#fff8e7",
              textShadow:
                "0 1px 2px rgba(60, 16, 24, 0.85), 0 0 1px rgba(60, 16, 24, 0.9)",
            }}
            lang={lang}
          >
            {effectiveHeading}
          </p>
        )}
      </div>
    ) : null;

  const hasRich = Boolean(style?.richHtml?.trim());
  const richContentNode = hasRich ? (
    <div
      className="break-words [&_div]:min-h-[1em] [&_p]:mb-1.5 [&_img]:max-w-full [&_img.kalvettu-inline-img]:align-middle [&_img.kalvettu-inline-img--left]:float-left [&_img.kalvettu-inline-img--left]:mr-2 [&_img.kalvettu-inline-img--left]:mb-1 [&_img.kalvettu-inline-img--right]:float-right [&_img.kalvettu-inline-img--right]:ml-2 [&_img.kalvettu-inline-img--right]:mb-1"
      style={textStyle}
      lang={lang}
      dangerouslySetInnerHTML={{
        __html: sanitizeSectionHtml(
          resolveSectionRichHtml(style!.richHtml!, media)
        ),
      }}
    />
  ) : null;

  // Text/body only (section image at "top" is rendered above the heading so it
  // truly sits at the top of the A5 page).
  let bodyNode: React.ReactNode = null;
  if (sideImage && hasTextContent) {
    const plainOrEmpty = text.trim() ? (
      <p className="whitespace-pre-wrap" style={textStyle} lang={lang}>
        {text}
      </p>
    ) : (
      <p className="text-center text-xs italic text-stone-400">
        No text yet — start typing to preview on the A5 page.
      </p>
    );
    bodyNode = (
      <div
        className={`flex min-h-0 flex-1 gap-2 ${
          imgPos === "right" ? "flex-row-reverse" : "flex-row"
        }`}
      >
        {sideImage}
        <div className="min-w-0 flex-1 overflow-hidden">
          {hasRich ? richContentNode : plainOrEmpty}
        </div>
      </div>
    );
  } else if (hasRich) {
    if (imgPos === "middle" && imageBlock) {
      // Best-effort: put image after the first block of rich HTML.
      const html = sanitizeSectionHtml(
        resolveSectionRichHtml(style!.richHtml!, media)
      );
      const splitAt = html.search(/<\/(?:div|p|h[1-3])>/i);
      if (splitAt > 0) {
        const end = html.indexOf(">", splitAt) + 1;
        const first = html.slice(0, end);
        const rest = html.slice(end);
        bodyNode = (
          <>
            <div
              className="break-words [&_div]:min-h-[1em] [&_p]:mb-1.5"
              style={textStyle}
              lang={lang}
              dangerouslySetInnerHTML={{ __html: first }}
            />
            {imageBlock}
            {rest.trim() ? (
              <div
                className="break-words [&_div]:min-h-[1em] [&_p]:mb-1.5"
                style={textStyle}
                lang={lang}
                dangerouslySetInnerHTML={{ __html: rest }}
              />
            ) : null}
          </>
        );
      } else {
        bodyNode = (
          <>
            {richContentNode}
            {imageBlock}
          </>
        );
      }
    } else {
      bodyNode = (
        <>
          {richContentNode}
          {imgPos === "bottom" && imageBlock}
        </>
      );
    }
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

  const pinContentToTop =
    imgPos === "top" ||
    imgPos === "left" ||
    imgPos === "right" ||
    Boolean(imageBlock && imgPos !== "bottom");

  // Frame chrome belongs on the book sheet (online / print). Only draw it here
  // in Admin A5 preview (`fitFrame`) so we don't nest a second border inside the leaf.
  const frameClass = fitFrame
    ? `kalvettu-page-frame kalvettu-page-frame--${pageFrame}`
    : "";

  return (
    <div
      ref={stageRef}
      className={
        fitFrame
          ? `relative flex aspect-[148/210] w-full flex-col overflow-hidden rounded-lg ${frameClass} ${
              fullPageImageOnly && !shouldShowHeading ? "p-1" : "p-4"
            }`
          : `relative flex h-full w-full min-h-0 flex-1 flex-col justify-start overflow-hidden ${
              fullPageImageOnly ? "kalvettu-full-page-image" : "px-1"
            }`
      }
    >
      {fullPageImageOnly ? (
        imageBlock
      ) : (
        <>
          {/* Top image sits above the heading so Position=Top is truly at the page top */}
          {imgPos === "top" && imageBlock}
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
          <div
            className={`flex min-h-0 flex-1 flex-col overflow-hidden ${
              pinContentToTop ? "justify-start" : "justify-center"
            }`}
          >
            {bodyNode}
          </div>
        </>
      )}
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
  bookPageFrame = "classic",
  defaultText,
  defaultImageRef,
  onApplyDefault,
  onToggleVisible,
  onChangeText,
  onChangeStyle,
  onUploadImage,
  onClear,
  readOnlyText = false,
  readOnlyNote,
  startExpanded = false,
  hideChrome = false,
  editKey,
  workspacePath,
  largeWorkspace = false,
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
  /** Book-wide ornamental frame (section may override via style.pageFrame). */
  bookPageFrame?: KalvettuPageFrameId;
  /** Suggested wording for “Default wording” mode (e.g. hymn text). */
  defaultText?: string;
  /** Suggested page image when applying defaults. */
  defaultImageRef?: string;
  /** Optional multi-page / structured default apply (thothiram). */
  onApplyDefault?: () => void;
  onToggleVisible: (next: boolean) => void;
  onChangeText: (next: string) => void;
  onChangeStyle: (next: SectionPageStyle) => void;
  onUploadImage?: (file: File) => Promise<string | null>;
  onClear: () => void;
  readOnlyText?: boolean;
  readOnlyNote?: string;
  /** Open the editor panel immediately (e.g. nested inside Page 3). */
  startExpanded?: boolean;
  /** Hide outer Display/title chrome when embedded in another section. */
  hideChrome?: boolean;
  /** Stable key for `?edit=` single-page workspace links. */
  editKey?: string;
  /** Base path for Print Kalvettu (e.g. `/dashboard/memorials/:id/print`). */
  workspacePath?: string;
  /** Focused single-page layout: larger editor + A5 preview. */
  largeWorkspace?: boolean;
}) {
  const hasContent = Boolean(
    value.trim() ||
      style.richHtml?.trim() ||
      style.imageRef ||
      style.pageTemplateRef ||
      style.deityOverlayRef ||
      sectionCanvasShouldRender(style)
  );
  const [expanded, setExpanded] = useState(startExpanded || largeWorkspace);
  useEffect(() => {
    if (largeWorkspace) setExpanded(true);
  }, [largeWorkspace]);

  const focusHref =
    editKey && workspacePath
      ? `${workspacePath}?edit=${encodeURIComponent(editKey)}`
      : null;
  const [uploadingImg, setUploadingImg] = useState(false);
  const [insertingInlineImg, setInsertingInlineImg] = useState(false);
  const [selectionColor, setSelectionColor] = useState("#6b1d2f");
  const [inlineImageSize, setInlineImageSize] =
    useState<InlineImageSize>("sm");
  const [inlineImageAlign, setInlineImageAlign] =
    useState<InlineImageAlign>("inline");
  const inlineImageInputRef = useRef<HTMLInputElement>(null);

  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastSyncedHtmlRef = useRef<string>("");

  const isFreeform = Boolean(style.customCanvas?.useCustom);
  const layoutMode: SectionLayoutMode = style.layoutMode ?? "combination";
  const resolvedPageFrame: KalvettuPageFrameId =
    style.pageFrame ?? bookPageFrame ?? "classic";
  const hasDefaultOption = Boolean(
    onApplyDefault || (defaultText && defaultText.trim())
  );
  const showSectionImageControls =
    layoutMode === "image" ||
    layoutMode === "combination" ||
    layoutMode === "default" ||
    layoutMode === "headingOnImage";
  const showParchmentControls = layoutMode === "parchment";
  const showTextEditor = layoutMode !== "image";
  const showInlineImageTools =
    layoutMode === "combination" ||
    layoutMode === "text" ||
    layoutMode === "default" ||
    layoutMode === "headingOnImage";

  function applyContentMode(mode: SectionLayoutMode) {
    if (mode === "default") {
      if (onApplyDefault) {
        onApplyDefault();
        return;
      }
      const nextText = (defaultText ?? "").trim();
      if (nextText) {
        lastSyncedHtmlRef.current = "";
        onChangeText(nextText);
      }
      onChangeStyle({
        ...style,
        layoutMode: "default",
        headingOnImage: false,
        pageTemplateRef: undefined,
        deityOverlayRef: undefined,
        richHtml: undefined,
        customCanvas: style.customCanvas
          ? { ...style.customCanvas, useCustom: false }
          : undefined,
        imageRef: defaultImageRef ?? style.imageRef,
        imagePosition: style.imagePosition ?? "top",
        imageHeightPct:
          defaultImageRef || style.imageRef
            ? Math.min(style.imageHeightPct ?? 22, 40)
            : style.imageHeightPct,
        showHeading: true,
      });
      return;
    }

    const next: SectionPageStyle = {
      ...style,
      layoutMode: mode,
      headingOnImage: mode === "headingOnImage",
      customCanvas: style.customCanvas
        ? { ...style.customCanvas, useCustom: false }
        : undefined,
    };
    if (mode === "image") {
      next.imageHeightPct = 100;
      next.showHeading = false;
      next.imagePosition = "top";
      next.imageFit = style.imageFit ?? "cover";
      next.pageTemplateRef = undefined;
      next.deityOverlayRef = undefined;
    } else if (mode === "text") {
      next.imageRef = undefined;
      next.headingOnImage = false;
      next.pageTemplateRef = undefined;
      next.deityOverlayRef = undefined;
      if (style.showHeading === false) next.showHeading = true;
    } else if (mode === "combination") {
      next.headingOnImage = false;
      next.pageTemplateRef = undefined;
      next.deityOverlayRef = undefined;
      if ((style.imageHeightPct ?? 0) >= 90) {
        next.imageHeightPct = 28;
      }
      if (style.showHeading === false) next.showHeading = true;
    } else if (mode === "headingOnImage") {
      next.showHeading = true;
      next.imagePosition = "top";
      next.imageHeightPct = 50;
      next.imageFit = style.imageFit ?? "contain";
      next.headingOnImageTopPct = style.headingOnImageTopPct ?? 9;
      next.pageTemplateRef = undefined;
      next.deityOverlayRef = undefined;
      if (!next.imageRef && defaultImageRef) {
        next.imageRef = defaultImageRef;
      }
    } else if (mode === "parchment") {
      next.showHeading = true;
      next.headingOnImage = false;
      next.imageRef = undefined;
      next.pageTemplateRef =
        style.pageTemplateRef || ORNATE_PARCHMENT_NEUTRAL;
      next.deityOverlayRef =
        style.deityOverlayRef || defaultImageRef || undefined;
      next.deityOverlayPlacement =
        style.deityOverlayPlacement ?? "belowBanner";
      next.headingOnImageTopPct =
        style.headingOnImageTopPct ?? PARCHMENT_LAYOUT.bannerTopPct;
      next.pageFrame = "classic";
    }
    onChangeStyle(next);
  }

  function applyParchmentFrame(src: string) {
    const frame = PARCHMENT_FRAME_GALLERY.find((f) => f.src === src);
    if (!frame) return;
    if (frame.neutral) {
      onChangeStyle({
        ...style,
        layoutMode: "parchment",
        pageTemplateRef: frame.src,
        showHeading: true,
        headingOnImage: false,
        imageRef: undefined,
        headingOnImageTopPct:
          style.headingOnImageTopPct ?? PARCHMENT_LAYOUT.bannerTopPct,
        deityOverlayRef:
          style.deityOverlayRef || defaultImageRef || undefined,
        deityOverlayPlacement:
          style.deityOverlayPlacement ?? "belowBanner",
        headingText:
          style.headingText ??
          (pageHeading.trim() ? pageHeading : undefined),
      });
      return;
    }
    // Ready-made baked template — use as full leaf; hide overlay heading/deity.
    onChangeStyle({
      ...style,
      layoutMode: "parchment",
      pageTemplateRef: frame.src,
      deityOverlayRef: undefined,
      showHeading: false,
      headingOnImage: false,
      imageRef: undefined,
      headingText: frame.bakedHeading ?? style.headingText,
    });
  }

  // Sync external value / richHtml into contentEditable when opened or changed externally.
  useEffect(() => {
    if (!expanded || isFreeform) return;
    const el = editorRef.current;
    if (!el) return;
    const raw = style.richHtml ?? plainTextToHtml(value);
    const desired = resolveSectionRichHtml(raw, media);
    if (el.innerHTML !== desired && lastSyncedHtmlRef.current !== desired) {
      el.innerHTML = desired;
      lastSyncedHtmlRef.current = desired;
    }
  }, [expanded, isFreeform, style.richHtml, value, media]);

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
        onChangeStyle({
          ...style,
          imageRef: ref,
          layoutMode:
            style.layoutMode === "text" ? "combination" : style.layoutMode,
          imagePosition: style.imagePosition ?? "top",
          imageHeightPct:
            style.layoutMode === "image"
              ? 100
              : Math.min(style.imageHeightPct ?? 28, 50),
        });
      }
    } finally {
      setUploadingImg(false);
    }
  }

  function insertInlineImageAtCursor(opts: {
    src: string;
    mediaRef?: string;
    size?: InlineImageSize;
    align?: InlineImageAlign;
  }) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    restoreSelection();

    const size =
      INLINE_IMAGE_SIZES.find((s) => s.value === (opts.size ?? inlineImageSize)) ??
      INLINE_IMAGE_SIZES[0];
    const align = opts.align ?? inlineImageAlign;

    const img = document.createElement("img");
    img.src = opts.src;
    if (opts.mediaRef) img.setAttribute("data-media-ref", opts.mediaRef);
    img.alt = "";
    img.width = size.widthPx;
    img.className =
      align === "left"
        ? "kalvettu-inline-img kalvettu-inline-img--left"
        : align === "right"
          ? "kalvettu-inline-img kalvettu-inline-img--right"
          : "kalvettu-inline-img";
    img.style.width = `${size.widthPx}px`;
    img.style.height = "auto";
    img.style.maxWidth = "40%";
    img.style.borderRadius = "4px";
    img.style.objectFit = "cover";
    if (align === "left") {
      img.style.float = "left";
      img.style.margin = "0 0.5em 0.25em 0";
    } else if (align === "right") {
      img.style.float = "right";
      img.style.margin = "0 0 0.25em 0.5em";
    } else {
      img.style.display = "inline-block";
      img.style.verticalAlign = "middle";
      img.style.margin = "0 0.35em";
    }

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) {
        range.deleteContents();
        range.insertNode(img);
        // Place caret after the image
        range.setStartAfter(img);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        savedRangeRef.current = range.cloneRange();
      } else {
        el.appendChild(img);
      }
    } else {
      el.appendChild(img);
    }
    syncFromEditor();
  }

  async function handleInlineImageUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadImage) return;
    setInsertingInlineImg(true);
    try {
      const ref = await onUploadImage(file);
      if (!ref) return;
      const src =
        resolveCoverImageSrc(ref, {
          coverTopUrl,
          coverBottomUrl,
          media,
        }) ?? "";
      if (!src) return;
      insertInlineImageAtCursor({
        src,
        mediaRef: ref.startsWith("media:") ? ref : undefined,
      });
    } finally {
      setInsertingInlineImg(false);
    }
  }

  function handlePickInlineFromMedia(mediaId: string) {
    if (!mediaId) return;
    const item = media.find((m) => m.mediaId === mediaId);
    if (!item?.fileUrl) return;
    insertInlineImageAtCursor({
      src: item.fileUrl,
      mediaRef: `media:${mediaId}`,
    });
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

  const effectiveRows = largeWorkspace ? Math.max(rows, 12) : rows;
  const minEditorHeight = `${Math.max(7, effectiveRows * 1.5)}rem`;

  return (
    <section
      className={`rounded-xl border p-4 transition ${
        hideChrome
          ? "border-transparent bg-transparent p-0 shadow-none"
          : visible
            ? "border-stone-200 bg-white"
            : "border-stone-200/80 bg-stone-50/80 opacity-80"
      } ${largeWorkspace ? "shadow-sm ring-1 ring-maroon-200/60" : ""}`}
    >
      {!hideChrome && (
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
          {focusHref && !largeWorkspace && (
            <>
              <a
                href={focusHref}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                Edit large
              </a>
              <a
                href={focusHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                New tab
              </a>
            </>
          )}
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
      )}

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-stone-100 pt-3">
          {/* Editor surface vs advanced freeform */}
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
                Guided page editor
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
                Advanced: freeform canvas
              </button>
            </div>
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
            <div
              className={`grid gap-4 ${
                largeWorkspace
                  ? "lg:grid-cols-[minmax(0,1fr)_minmax(280px,380px)]"
                  : "md:grid-cols-[1fr_240px]"
              }`}
            >
              {/* Left: Editable Heading + Selection-based Rich Editor + Toolbar + Image Controls */}
              <div className="space-y-2.5">
                {/* Content modes — skipped when parent (e.g. Page 3) already shows them */}
                {!hideChrome && (
                <div className="space-y-2 rounded-lg border border-maroon-200/70 bg-maroon-50/40 p-3 text-xs">
                  <div>
                    <p className="font-medium text-maroon-900">
                      How do you want to fill this page?
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-600">
                      Choose one path — the tools below match your choice.
                    </p>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {SECTION_CONTENT_MODE_OPTIONS.filter(
                      (mode) => mode.value !== "default" || hasDefaultOption
                    ).map((mode) => {
                      const selected = layoutMode === mode.value;
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          title={mode.hint}
                          onClick={() => applyContentMode(mode.value)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition ${
                            selected
                              ? "border-maroon-600 bg-white text-maroon-950 shadow-sm ring-1 ring-maroon-600/30"
                              : "border-stone-200 bg-white/80 text-stone-700 hover:border-maroon-300"
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                                selected
                                  ? "bg-maroon-700 text-white"
                                  : "bg-stone-200 text-stone-600"
                              }`}
                            >
                              {mode.step}
                            </span>
                            <span className="font-medium">{mode.label}</span>
                          </span>
                          <span className="mt-1 block text-[11px] leading-snug text-stone-500">
                            {mode.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {layoutMode === "default" && (
                    <p className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2 py-1.5 text-[11px] text-emerald-900">
                      Using suggested wording
                      {hasDefaultOption
                        ? ". You can still edit the text below, or switch to Words only / Image + words."
                        : "."}
                    </p>
                  )}
                  {layoutMode === "combination" && (
                    <p className="text-[11px] text-stone-600">
                      Tip: add a <strong>page picture</strong> (above or beside
                      the text), and/or insert <strong>pictures inside your
                      writing</strong> with the word-editor toolbar.
                    </p>
                  )}
                  {layoutMode === "headingOnImage" && (
                    <p className="rounded-md border border-amber-200 bg-amber-50/80 px-2 py-1.5 text-[11px] text-amber-950">
                      Upload a decorative page picture (e.g. Ganesha parchment).
                      The heading sits on the top of the image; verses go in the
                      word editor below. Adjust “Heading height on picture” if
                      the title needs to sit in a banner.
                    </p>
                  )}
                  {layoutMode === "parchment" && (
                    <p className="rounded-md border border-amber-200 bg-amber-50/80 px-2 py-1.5 text-[11px] text-amber-950">
                      Use the <strong>neutral ornate frame</strong>, then pick
                      any deity to sit above or below the red banner. The
                      section title fills the banner; verses go in the cream
                      area. Ready-made frames (Skanda / Sakalakala) already have
                      the god painted in.
                    </p>
                  )}
                </div>
                )}

                {/* Ornamental page frame (book default or override) — not used on parchment art */}
                {layoutMode !== "parchment" && (
                <div className="space-y-1.5 rounded-lg border border-stone-200 bg-white p-2.5 text-xs">
                  <span className="font-medium text-stone-700">
                    Page frame
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...style };
                        delete next.pageFrame;
                        onChangeStyle(next);
                      }}
                      className={`rounded border px-2 py-0.5 ${
                        !style.pageFrame
                          ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                          : "border-stone-300 text-stone-600"
                      }`}
                    >
                      Book default
                    </button>
                    {KALVETTU_PAGE_FRAME_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        title={opt.description}
                        onClick={() =>
                          onChangeStyle({ ...style, pageFrame: opt.value })
                        }
                        className={`rounded border px-2 py-0.5 ${
                          style.pageFrame === opt.value
                            ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                            : "border-stone-300 text-stone-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                )}

                {/* Editable page heading (pre-filled from default, can be customized or hidden) */}
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-stone-700">
                    <input
                      type="checkbox"
                      checked={style.showHeading !== false}
                      disabled={layoutMode === "image"}
                      onChange={(e) =>
                        onChangeStyle({
                          ...style,
                          showHeading: e.target.checked,
                        })
                      }
                      className="accent-maroon-700"
                    />
                    {layoutMode === "parchment" ? "Banner title:" : "Heading:"}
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

                {showTextEditor && (
                <>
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
                    <option value="0.55em">Tiny</option>
                    <option value="0.7em">Extra small</option>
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

                  {/* Base page font size — allows small hymn / venba sizes */}
                  <div className="ml-auto w-[9.5rem]">
                    <NumberStepper
                      label="Text size"
                      suffix="px"
                      value={style.fontSize ?? 13}
                      min={4}
                      max={24}
                      step={0.5}
                      onChange={(fontSize) =>
                        onChangeStyle({ ...style, fontSize })
                      }
                    />
                  </div>
                </div>
                <p className="text-[11px] text-stone-500">
                  Word editor: select any words to bold, colour, or resize them —
                  like a simple document editor.
                </p>

                {showInlineImageTools && (
                  <div className="space-y-1.5 rounded-lg border border-stone-200 bg-cream-50/50 p-2.5 text-xs">
                    <p className="font-medium text-stone-800">
                      Pictures inside your writing
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Click in the text where the picture should appear, choose
                      size, then upload or pick a photo.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={inlineImageSize}
                        onChange={(e) =>
                          setInlineImageSize(e.target.value as InlineImageSize)
                        }
                        className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs text-stone-700"
                        title="How large the picture appears in the text"
                      >
                        {INLINE_IMAGE_SIZES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={inlineImageAlign}
                        onChange={(e) =>
                          setInlineImageAlign(
                            e.target.value as InlineImageAlign
                          )
                        }
                        className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs text-stone-700"
                        title="How the picture sits with the words"
                      >
                        <option value="inline">In the line</option>
                        <option value="left">Left, words wrap</option>
                        <option value="right">Right, words wrap</option>
                      </select>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const id = e.target.value;
                          e.target.value = "";
                          if (id) handlePickInlineFromMedia(id);
                        }}
                        className="min-w-0 max-w-[150px] truncate rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs text-stone-700"
                      >
                        <option value="">From memorial photos…</option>
                        {media
                          .filter((m) => m.mediaType === "photo" && m.fileUrl)
                          .map((m) => {
                            const raw = (m.caption || "Photo")
                              .replace(/^\[kalvettu-book\]\s*/i, "")
                              .trim();
                            const label =
                              raw.length > 28 ? `${raw.slice(0, 25)}…` : raw;
                            return (
                              <option key={m.mediaId} value={m.mediaId}>
                                {label}
                              </option>
                            );
                          })}
                      </select>
                      {onUploadImage && (
                        <label className="inline-flex cursor-pointer items-center rounded border border-maroon-300 bg-maroon-50 px-2 py-0.5 text-xs font-medium text-maroon-800 hover:bg-maroon-100">
                          {insertingInlineImg
                            ? "Uploading…"
                            : "Upload into text"}
                          <input
                            ref={inlineImageInputRef}
                            type="file"
                            accept="image/*"
                            disabled={insertingInlineImg}
                            className="hidden"
                            onChange={(e) => void handleInlineImageUpload(e)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )}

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
                          No biography written yet. Add it on the biography page.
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

                </>
                )}

                {/* Parchment + deity — reusable neutral frame for any section */}
                {showParchmentControls && (
                <div className="space-y-2.5 rounded-lg border border-maroon-200/70 bg-maroon-50/30 p-3 text-xs">
                  <div>
                    <p className="font-medium text-maroon-900">
                      Parchment frame
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-600">
                      Start from the neutral frame, then swap the deity. Or pick
                      a ready-made leaf (god already painted in).
                    </p>
                  </div>

                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {PARCHMENT_FRAME_GALLERY.map((frame) => {
                      const selected =
                        (style.pageTemplateRef || ORNATE_PARCHMENT_NEUTRAL) ===
                        frame.src;
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          title={frame.hint}
                          onClick={() => applyParchmentFrame(frame.src)}
                          className={`rounded-lg border px-2 py-1.5 text-left transition ${
                            selected
                              ? "border-maroon-600 bg-white shadow-sm ring-1 ring-maroon-600/30"
                              : "border-stone-200 bg-white/80 hover:border-maroon-300"
                          }`}
                        >
                          <span className="font-medium text-stone-800">
                            {frame.label}
                          </span>
                          <span className="mt-0.5 block text-[10px] leading-snug text-stone-500">
                            {frame.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {PARCHMENT_FRAME_GALLERY.find(
                    (f) =>
                      f.src ===
                      (style.pageTemplateRef || ORNATE_PARCHMENT_NEUTRAL)
                  )?.neutral !== false && (
                    <div className="space-y-2 border-t border-maroon-100 pt-2">
                      <p className="font-medium text-stone-800">
                        Deity on the parchment
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeStyle({
                              ...style,
                              deityOverlayRef: undefined,
                            })
                          }
                          className={`rounded border px-2 py-1 ${
                            !style.deityOverlayRef
                              ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                              : "border-stone-300 text-stone-600"
                          }`}
                        >
                          None
                        </button>
                        {DEITY_ART_GALLERY.map((art) => {
                          const active = style.deityOverlayRef === art.src;
                          return (
                            <button
                              key={art.id}
                              type="button"
                              title={art.label}
                              onClick={() =>
                                onChangeStyle({
                                  ...style,
                                  layoutMode: "parchment",
                                  pageTemplateRef:
                                    style.pageTemplateRef ||
                                    ORNATE_PARCHMENT_NEUTRAL,
                                  deityOverlayRef: art.src,
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 ${
                                active
                                  ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                                  : "border-stone-300 text-stone-600"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={art.src}
                                alt=""
                                className="h-5 w-5 object-contain"
                              />
                              {art.tamilLabel}
                            </button>
                          );
                        })}
                      </div>

                      {media.some((m) => m.mediaType === "photo") && (
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] text-stone-600">
                            Or use a memorial photo as the deity
                          </span>
                          <select
                            value={
                              style.deityOverlayRef?.startsWith("media:")
                                ? style.deityOverlayRef
                                : ""
                            }
                            onChange={(e) =>
                              onChangeStyle({
                                ...style,
                                deityOverlayRef: e.target.value || undefined,
                              })
                            }
                            className="rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
                          >
                            <option value="">Gallery deity / none</option>
                            {media
                              .filter((m) => m.mediaType === "photo")
                              .map((m, idx) => (
                                <option
                                  key={m.mediaId}
                                  value={`media:${m.mediaId}`}
                                >
                                  {(m.caption?.trim() || `Photo ${idx + 1}`).replace(
                                    /^\[kalvettu-book\]\s*/i,
                                    ""
                                  )}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}

                      {onUploadImage && (
                        <label className="inline-flex cursor-pointer rounded border border-maroon-300 bg-maroon-50 px-2.5 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-100">
                          {uploadingImg ? "Uploading…" : "Upload custom deity"}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingImg}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file || !onUploadImage) return;
                              setUploadingImg(true);
                              try {
                                const ref = await onUploadImage(file);
                                if (ref) {
                                  onChangeStyle({
                                    ...style,
                                    layoutMode: "parchment",
                                    pageTemplateRef:
                                      style.pageTemplateRef ||
                                      ORNATE_PARCHMENT_NEUTRAL,
                                    deityOverlayRef: ref,
                                  });
                                }
                              } finally {
                                setUploadingImg(false);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      )}

                      {style.deityOverlayRef && (
                        <div className="space-y-2">
                          <p className="text-[11px] font-medium text-stone-700">
                            Deity placement
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                {
                                  value: "aboveBanner" as const,
                                  label: "Above banner",
                                  hint: "Like Skanda Sashti — god sits over the red title",
                                },
                                {
                                  value: "belowBanner" as const,
                                  label: "Below banner",
                                  hint: "Like Sakalakala Valli — god sits under the title",
                                },
                              ] as const
                            ).map((opt) => {
                              const active =
                                (style.deityOverlayPlacement ??
                                  "belowBanner") === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  title={opt.hint}
                                  onClick={() =>
                                    onChangeStyle({
                                      ...style,
                                      deityOverlayPlacement: opt.value,
                                      deityOverlayTopPct: undefined,
                                      deityOverlayWidthPct: undefined,
                                    })
                                  }
                                  className={`rounded border px-2 py-1 ${
                                    active
                                      ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                                      : "border-stone-300 text-stone-600"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                          <div className="max-w-[11rem]">
                            <NumberStepper
                              label="Deity size"
                              suffix="%"
                              value={
                                style.deityOverlayWidthPct ??
                                ((style.deityOverlayPlacement ??
                                  "belowBanner") === "aboveBanner"
                                  ? PARCHMENT_LAYOUT.deityAbove.widthPct
                                  : PARCHMENT_LAYOUT.deityBelow.widthPct)
                              }
                              min={16}
                              max={48}
                              step={1}
                              onChange={(deityOverlayWidthPct) =>
                                onChangeStyle({
                                  ...style,
                                  deityOverlayWidthPct,
                                })
                              }
                            />
                          </div>
                        </div>
                      )}

                      <div className="max-w-[11rem]">
                        <NumberStepper
                          label="Title height in red banner"
                          suffix="%"
                          value={
                            style.headingOnImageTopPct ??
                            PARCHMENT_LAYOUT.bannerTopPct
                          }
                          min={6}
                          max={18}
                          step={0.5}
                          onChange={(headingOnImageTopPct) =>
                            onChangeStyle({
                              ...style,
                              headingOnImageTopPct,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
                )}

                {/* Page picture — one clear place (not mixed with in-text inserts) */}
                {showSectionImageControls && (
                <div className="space-y-2.5 rounded-lg border border-stone-200 bg-white p-3 text-xs">
                  <div>
                    <p className="font-medium text-stone-800">
                      {layoutMode === "image"
                        ? "Full-page image"
                        : layoutMode === "headingOnImage"
                          ? "Page picture (heading on top)"
                          : "Page picture"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {layoutMode === "image"
                        ? "Choose or upload one image that fills the A5 leaf."
                        : layoutMode === "headingOnImage"
                          ? "Upload your decorative template. Title locks onto the top of this picture; body text stays below."
                          : "Optional picture for the page layout (above, between, or beside the words). Separate from pictures inserted inside the writing."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={style.imageRef ?? ""}
                      onChange={(e) =>
                        onChangeStyle({
                          ...style,
                          imageRef: e.target.value || undefined,
                        })
                      }
                      className="min-w-0 max-w-full flex-1 truncate rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">
                        {layoutMode === "image"
                          ? "Choose an image…"
                          : "No page picture"}
                      </option>
                      <option value="lamp">Brass Kuthu Vilakku Lamp</option>
                      <optgroup label="Devotional art">
                        {DEITY_ART_GALLERY.map((art) => (
                          <option key={art.id} value={art.src}>
                            {art.tamilLabel} — {art.label}
                          </option>
                        ))}
                      </optgroup>
                      {media.length > 0 && (
                        <optgroup label="Memorial photos">
                          {media
                            .filter((m) => m.mediaType === "photo")
                            .map((m, idx) => {
                              const raw = (
                                m.caption?.trim() || `Photo ${idx + 1}`
                              ).replace(/^\[kalvettu-book\]\s*/i, "");
                              const short =
                                raw.length > 34
                                  ? `${raw.slice(0, 32)}…`
                                  : raw;
                              return (
                                <option
                                  key={m.mediaId}
                                  value={`media:${m.mediaId}`}
                                >
                                  {short}
                                </option>
                              );
                            })}
                        </optgroup>
                      )}
                    </select>

                    {onUploadImage && (
                      <label className="cursor-pointer rounded border border-maroon-300 bg-maroon-50 px-2.5 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-100">
                        {uploadingImg ? "Uploading…" : "Upload page picture"}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingImg}
                          onChange={(e) => void handleSectionImageUpload(e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {style.imageRef && layoutMode === "image" && (
                    <label className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-stone-600">How it fits</span>
                      <select
                        value={style.imageFit ?? "cover"}
                        onChange={(e) =>
                          onChangeStyle({
                            ...style,
                            imageFit: e.target.value as "contain" | "cover",
                          })
                        }
                        className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs"
                      >
                        <option value="cover">Fill page (may crop)</option>
                        <option value="contain">Show whole image</option>
                      </select>
                    </label>
                  )}

                  {style.imageRef && layoutMode === "headingOnImage" && (
                    <div className="space-y-2 border-t border-stone-100 pt-2">
                      <p className="text-[11px] text-stone-600">
                        Picture stays in the top half; the heading is drawn on
                        the image (for banner templates like Ganesha parchment).
                      </p>
                      <div>
                        <p className="text-[11px] font-medium text-stone-700">
                          Picture size
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {PAGE_IMAGE_SIZE_PRESETS.map((preset) => {
                            const active =
                              Math.abs(
                                (style.imageHeightPct ?? 50) - preset.pct
                              ) <= 3;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                title={preset.hint}
                                onClick={() =>
                                  onChangeStyle({
                                    ...style,
                                    imageHeightPct: preset.pct,
                                    imagePosition: "top",
                                    headingOnImage: true,
                                  })
                                }
                                className={`rounded border px-2 py-1 ${
                                  active
                                    ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                                    : "border-stone-300 text-stone-600"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="max-w-[11rem]">
                        <NumberStepper
                          label="Heading height on picture"
                          suffix="%"
                          value={style.headingOnImageTopPct ?? 9}
                          min={4}
                          max={28}
                          step={0.5}
                          onChange={(headingOnImageTopPct) =>
                            onChangeStyle({
                              ...style,
                              headingOnImageTopPct,
                              headingOnImage: true,
                            })
                          }
                        />
                      </div>
                      <label className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-stone-600">
                          How it fits its box
                        </span>
                        <select
                          value={style.imageFit ?? "contain"}
                          onChange={(e) =>
                            onChangeStyle({
                              ...style,
                              imageFit: e.target.value as "contain" | "cover",
                            })
                          }
                          className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs"
                        >
                          <option value="contain">Show whole image</option>
                          <option value="cover">Fill box (may crop)</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {style.imageRef &&
                    (layoutMode === "combination" ||
                      layoutMode === "default") && (
                      <div className="space-y-2 border-t border-stone-100 pt-2">
                        <div>
                          <p className="text-[11px] font-medium text-stone-700">
                            Where on the page?
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(
                              [
                                {
                                  value: "top" as const,
                                  label: "Above words",
                                },
                                {
                                  value: "middle" as const,
                                  label: "Between words",
                                },
                                {
                                  value: "bottom" as const,
                                  label: "Below words",
                                },
                                {
                                  value: "left" as const,
                                  label: "Left of words",
                                },
                                {
                                  value: "right" as const,
                                  label: "Right of words",
                                },
                              ] as const
                            ).map((pos) => (
                              <button
                                key={pos.value}
                                type="button"
                                onClick={() =>
                                  onChangeStyle({
                                    ...style,
                                    imagePosition: pos.value,
                                  })
                                }
                                className={`rounded border px-2 py-1 ${
                                  (style.imagePosition ?? "top") === pos.value
                                    ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                                    : "border-stone-300 text-stone-600"
                                }`}
                              >
                                {pos.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="text-[11px] font-medium text-stone-700">
                            Picture size
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {PAGE_IMAGE_SIZE_PRESETS.map((preset) => {
                              const active =
                                Math.abs(
                                  (style.imageHeightPct ?? 28) - preset.pct
                                ) <= 3;
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  title={preset.hint}
                                  onClick={() =>
                                    onChangeStyle({
                                      ...style,
                                      imageHeightPct: preset.pct,
                                    })
                                  }
                                  className={`rounded border px-2 py-1 ${
                                    active
                                      ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                                      : "border-stone-300 text-stone-600"
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2 max-w-[11rem]">
                            <NumberStepper
                              label="Fine-tune size"
                              suffix="%"
                              value={Math.min(
                                55,
                                Math.max(12, style.imageHeightPct ?? 28)
                              )}
                              min={12}
                              max={55}
                              step={1}
                              onChange={(imageHeightPct) =>
                                onChangeStyle({ ...style, imageHeightPct })
                              }
                            />
                          </div>
                        </div>

                        <label className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-stone-600">
                            How it fits its box
                          </span>
                          <select
                            value={style.imageFit ?? "contain"}
                            onChange={(e) =>
                              onChangeStyle({
                                ...style,
                                imageFit: e.target.value as
                                  | "contain"
                                  | "cover",
                              })
                            }
                            className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs"
                          >
                            <option value="contain">Show whole image</option>
                            <option value="cover">Fill box (may crop)</option>
                          </select>
                        </label>

                        <p className="text-[11px] text-stone-500">
                          Need the image alone on the leaf? Switch to{" "}
                          <button
                            type="button"
                            className="font-medium text-maroon-800 underline"
                            onClick={() => applyContentMode("image")}
                          >
                            Full-page image
                          </button>
                          .
                        </p>
                      </div>
                    )}
                </div>
                )}
              </div>

              {/* Right: Live A5 Preview */}
              <div className="space-y-1">
                <p className="text-center text-[11px] font-medium text-stone-500">
                  Live A5 Page Preview
                </p>
                <div
                  className={`mx-auto ${
                    largeWorkspace ? "max-w-[360px]" : "max-w-[240px]"
                  }`}
                >
                  <KalvettuSectionPageView
                    heading={pageHeading}
                    text={value}
                    style={style}
                    pageFrame={resolvedPageFrame}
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
