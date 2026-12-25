"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import DOMPurify from "dompurify";
import {
  ORNATE_PARCHMENT_NEUTRAL,
  PARCHMENT_FRAME_GALLERY,
  PARCHMENT_LAYOUT,
  buildSectionCanvasForEditor,
  buildSectionDefaultCanvas,
  resolveKalvettuFontFamily,
  sectionHtmlPlain,
  type DeityOverlayPlacement,
  type KalvettuPageFrameId,
  type SectionLayoutMode,
  type SectionPageStyle,
  sectionCanvasShouldRender,
} from "@/lib/kalvettu-book-config";
import {
  KalvettuCoverCanvas,
  KalvettuCoverDesigner,
  resolveCoverImageSrc,
} from "@/components/KalvettuCoverDesigner";
import type { MediaItem } from "@/lib/types";

function overlayCanvasLeaf(
  design: ReturnType<typeof buildSectionCanvasForEditor>,
  body: {
    text: string;
    html?: string;
    heading?: string;
    overlayBody: boolean;
  }
) {
  if (!body.overlayBody && body.heading === undefined) return design;
  return {
    ...design,
    elements: design.elements.map((el) => {
      if (el.id === "sec-heading" && body.heading !== undefined) {
        return { ...el, text: body.heading };
      }
      if (el.id === "sec-body" && body.overlayBody) {
        return {
          ...el,
          text: body.text,
          html: body.html?.trim() ? body.html : undefined,
        };
      }
      return el;
    }),
  };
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
function FitSectionText({
  children,
  fontSize,
}: {
  children: ReactNode;
  fontSize: number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => {
      const target =
        (box.firstElementChild as HTMLElement | null) ?? box;
      target.style.fontSize = `${fontSize}px`;
      let size = fontSize;
      let guard = 0;
      while (
        (box.scrollHeight > box.clientHeight + 1 ||
          target.scrollHeight > box.clientHeight + 1) &&
        size > 4 &&
        guard++ < 48
      ) {
        size = Math.max(4, Math.round((size - 0.25) * 100) / 100);
        target.style.fontSize = `${size}px`;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [fontSize]);

  return (
    <div ref={boxRef} className="h-full min-h-0 overflow-hidden">
      {children}
    </div>
  );
}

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
  preserveArtworkAspect = false,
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
  /** Profile page: keep the portrait proportions on the A5 leaf. */
  preserveArtworkAspect?: boolean;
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
            : "kalvettu-canvas-leaf h-full w-full"
        }
      >
        <KalvettuCoverCanvas
          design={style.customCanvas}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={media}
          fillLeaf={!fitFrame}
          preserveArtworkAspect={preserveArtworkAspect}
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
            <FitSectionText fontSize={computedFont}>{parchmentBody}</FitSectionText>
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
    Boolean(text.trim() || sectionHtmlPlain(style?.richHtml));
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
 * Admin Kalvettu section card: freeform A5 canvas with parchment and deity under it.
 */
export function KalvettuSectionEditor({
  title,
  pageHeading,
  subtitle,
  value,
  style,
  visible,
  lang = "ta",
  coverTopUrl,
  coverBottomUrl,
  media,
  bookPageFrame,
  defaultText,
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
  preserveArtworkAspect = false,
  previewFolio,
  canvasText,
  canvasHtml,
  canvasHeading,
  canvasPageIndex = 0,
  canvasPageCount = 0,
  onCanvasPageChange,
  previewContent,
  previewPages,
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
  /** Suggested wording for “Default wording” (e.g. hymn text). */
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
  /** Profile page: keep portrait proportions in the canvas and preview. */
  preserveArtworkAspect?: boolean;
  previewFolio?: string;
  /** Optional first-leaf text when the book paginates a long section. */
  canvasText?: string;
  /** Optional formatted HTML for the current canvas leaf. */
  canvasHtml?: string;
  canvasHeading?: string;
  canvasPageIndex?: number;
  canvasPageCount?: number;
  onCanvasPageChange?: (index: number) => void;
  /** Optional A5 preview body that matches the online book leaf. */
  previewContent?: ReactNode;
  /** Extra biography leaves shown in Preview. */
  previewPages?: ReactNode[];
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

  const editorHeading =
    style.headingText !== undefined ? style.headingText : pageHeading;
  const canvasBody = canvasText ?? value;
  const builtCanvas = buildSectionCanvasForEditor({
    heading: editorHeading,
    text: canvasBody,
    style,
    lang,
  });
  const editorCanvas = overlayCanvasLeaf(builtCanvas, {
    text: canvasBody,
    html: canvasHtml,
    heading: canvasHeading ?? editorHeading,
    overlayBody: canvasText !== undefined || canvasHtml !== undefined,
  });
  const defaultCanvas = overlayCanvasLeaf(
    buildSectionDefaultCanvas({
      heading: pageHeading,
      text: canvasBody,
      style,
      lang,
    }),
    {
      text: canvasBody,
      html: canvasHtml,
      heading: canvasHeading ?? pageHeading,
      overlayBody: canvasText !== undefined || canvasHtml !== undefined,
    }
  );

  function persistCanvas(nextDesign: typeof editorCanvas) {
    const keepHeading =
      canvasPageIndex > 0
        ? style.headingText !== undefined
          ? style.headingText
          : pageHeading
        : undefined;
    const persistedDesign =
      keepHeading !== undefined
        ? {
            ...nextDesign,
            pageTitle: keepHeading,
            elements: nextDesign.elements.map((el) =>
              el.id === "sec-heading" ? { ...el, text: keepHeading } : el
            ),
          }
        : nextDesign;
    const bodyEl = persistedDesign.elements.find((el) => el.id === "sec-body");
    const bodyHtml = bodyEl?.html?.trim() ?? "";
    const bodyText = bodyEl?.text ?? value;
    const nextValue = bodyHtml || bodyText;
    const currentValue = (canvasHtml ?? "").trim() || canvasBody;
    if (!readOnlyText && nextValue !== currentValue) {
      onChangeText(nextValue);
    }
    onChangeStyle({
      ...style,
      headingText:
        persistedDesign.pageTitle ??
        persistedDesign.elements.find((el) => el.id === "sec-heading")?.text ??
        style.headingText,
      pageTemplateRef: nextDesign.parchmentRef,
      deityOverlayRef: nextDesign.deityRef,
      deityOverlayPlacement: nextDesign.deityPlacement,
      deityOverlayTopPct: nextDesign.deityTopPct,
      deityOverlayWidthPct: nextDesign.deityWidthPct,
      fontSize: bodyEl?.fontSize ?? style.fontSize,
      richHtml:
        canvasText !== undefined || canvasHtml !== undefined
          ? style.richHtml
          : bodyHtml || style.richHtml,
      color: bodyEl?.color ?? style.color,
      fontFamily: bodyEl?.font ?? style.fontFamily,
      align: bodyEl?.align ?? style.align,
      bold: bodyEl?.bold ?? style.bold,
      italic: bodyEl?.italic ?? style.italic,
      customCanvas: { ...persistedDesign, useCustom: true },
      pageNumberPosition: nextDesign.pageNumberPosition ?? "bottom",
      showPageNumber: nextDesign.showPageNumber !== false,
    });
  }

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

      {(expanded || hideChrome) && (
        <div className={`space-y-3 ${hideChrome ? "" : "mt-4 border-t border-stone-100 pt-3"}`}>
          {readOnlyNote && (
            <p className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] text-stone-600">
              {readOnlyNote}
            </p>
          )}
          {(onApplyDefault || (defaultText && defaultText.trim())) && (
            <button
              type="button"
              onClick={() => {
                if (onApplyDefault) {
                  onApplyDefault();
                  return;
                }
                const nextText = (defaultText ?? "").trim();
                if (nextText) onChangeText(nextText);
              }}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
            >
              Use default wording
            </button>
          )}
          <KalvettuCoverDesigner
            title={`${pageHeading} — Freeform A5 Canvas`}
            subtitle="Drag images and text on the A5 page. Under the canvas, choose parchment and a deity, or upload new images."
            design={editorCanvas}
            defaultDesign={defaultCanvas}
            coverTopUrl={coverTopUrl}
            coverBottomUrl={coverBottomUrl}
            media={media}
            onUploadImage={onUploadImage}
            startExpanded
            lockOpen
            preserveArtworkAspect={preserveArtworkAspect}
            pageFrame={style.pageFrame ?? bookPageFrame ?? "classic"}
            previewFolio={previewFolio}
            previewPages={previewPages}
            canvasPageIndex={canvasPageIndex}
            canvasPageCount={canvasPageCount}
            canvasPageLabel={
              canvasPageCount > 1
                ? `${canvasHeading ?? pageHeading} · page ${canvasPageIndex + 1} of ${canvasPageCount}`
                : undefined
            }
            onCanvasPageChange={onCanvasPageChange}
            previewContent={
              previewContent ??
              (sectionCanvasShouldRender(style) ? undefined : (
                <KalvettuSectionPageView
                  heading={editorHeading}
                  text={canvasBody}
                  style={style}
                  lang={lang}
                  coverTopUrl={coverTopUrl}
                  coverBottomUrl={coverBottomUrl}
                  media={media}
                  showHeading={false}
                  pageFrame={style.pageFrame ?? bookPageFrame ?? "classic"}
                  preserveArtworkAspect={preserveArtworkAspect}
                />
              ))
            }
            onChange={persistCanvas}
          />
        </div>
      )}
    </section>
  );
}
