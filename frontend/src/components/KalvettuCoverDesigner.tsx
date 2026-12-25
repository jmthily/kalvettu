"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEITY_ART_GALLERY,
  KALVETTU_FONT_OPTIONS,
  PARCHMENT_FRAME_GALLERY,
  PARCHMENT_LAYOUT,
  resolveKalvettuFontFamily,
  type BookCoverDesign,
  type CoverElement,
  type DeityOverlayPlacement,
  type KalvettuFontKey,
  type KalvettuPageFrameId,
  type PageNumberPosition,
} from "@/lib/kalvettu-book-config";
import { NumberStepper } from "@/components/NumberStepper";
import type { MediaItem } from "@/lib/types";
import {
  PORTRAIT_FLOWERS_SRC,
  PORTRAIT_GARLAND_THICK_SRC,
  PORTRAIT_INCENSE_HOLDER_SRC,
  PORTRAIT_LAMP_SRC,
  PORTRAIT_SHORT_LAMP_SRC,
} from "@/lib/portrait-cover";
import {
  normalizePageNumberPosition,
  normalizeShowPageNumber,
} from "@/lib/kalvettu-book-config";
import { KalvettuPageNumberControls } from "@/components/KalvettuPageNumberControls";
import { CanvasRichTextField } from "@/components/CanvasRichTextField";
import { sanitizeTributeHtml } from "@/lib/tribute-html";

const LAMP_IMAGE_SRC = PORTRAIT_LAMP_SRC;
const A5_ASPECT = 148 / 210;

/** One large image that is the page artwork, even when heading or verse sits on it. */
function dominantPageImage(design: BookCoverDesign): CoverElement | null {
  if (design.parchmentRef || design.deityRef) return null;
  const images = design.elements.filter(
    (el) => el.kind === "image" && el.imageRef
  );
  if (images.length !== 1) return null;
  const image = images[0];
  if ((image.w ?? 0) < 85 || (image.h ?? 0) < 85) return null;
  return image;
}

/** Fit the whole image inside the A5 leaf without stretching it. */
function containedArtworkBox(
  imageAspect: number,
  frameAspect: number
): { left: number; top: number; width: number; height: number } {
  if (imageAspect <= 0 || frameAspect <= 0) {
    return { left: 0, top: 0, width: 100, height: 100 };
  }
  if (imageAspect > frameAspect) {
    const height = (frameAspect / imageAspect) * 100;
    return { left: 0, top: (100 - height) / 2, width: 100, height };
  }
  const width = (imageAspect / frameAspect) * 100;
  return { left: (100 - width) / 2, top: 0, width, height: 100 };
}

function kalvettuPhotoMedia(media: MediaItem[]): MediaItem[] {
  return media.filter((m) => m.mediaType === "photo" && m.fileUrl);
}

function kalvettuMediaLabel(item: MediaItem, index: number): string {
  const raw = (item.caption?.trim() || `Photo ${index + 1}`).replace(
    /^\[kalvettu-book\]\s*/i,
    ""
  );
  return raw.length > 34 ? `${raw.slice(0, 32)}…` : raw;
}

export function resolveCoverImageSrc(
  imageRef: string | undefined,
  opts: {
    coverTopUrl?: string | null;
    coverBottomUrl?: string | null;
    media?: MediaItem[];
  }
): string | null {
  if (!imageRef) return null;
  if (imageRef === "cover-top") return opts.coverTopUrl ?? null;
  if (imageRef === "cover-bottom") return opts.coverBottomUrl ?? null;
  if (imageRef === "lamp" || imageRef === "lamp-tall") return LAMP_IMAGE_SRC;
  if (imageRef === "lamp-short") return PORTRAIT_SHORT_LAMP_SRC;
  if (imageRef === "incense") return PORTRAIT_INCENSE_HOLDER_SRC;
  if (imageRef === "flowers") return PORTRAIT_FLOWERS_SRC;
  if (imageRef === "garland") return PORTRAIT_GARLAND_THICK_SRC;
  if (imageRef.startsWith("media:")) {
    const id = imageRef.slice("media:".length);
    return opts.media?.find((m) => m.mediaId === id)?.fileUrl ?? null;
  }
  return imageRef;
}

/**
 * Pixel-faithful A5 cover renderer used in both the live Book View / Print
 * and the interactive Admin Cover Designer.
 */
export function KalvettuCoverCanvas({
  design,
  coverTopUrl,
  coverBottomUrl,
  media,
  selectedId,
  interactive = false,
  fillLeaf = false,
  preserveArtworkAspect = false,
  onSelect,
  onMoveElement,
}: {
  design: BookCoverDesign;
  coverTopUrl?: string | null;
  coverBottomUrl?: string | null;
  media?: MediaItem[];
  selectedId?: string | null;
  interactive?: boolean;
  /** Book / print leaf: stretch to the A5 sheet instead of the editor card. */
  fillLeaf?: boolean;
  /** Profile page: keep the portrait proportions instead of stretching to A5. */
  preserveArtworkAspect?: boolean;
  onSelect?: (id: string | null) => void;
  onMoveElement?: (id: string, x: number, y: number) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const artworkRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [frameAspect, setFrameAspect] = useState(A5_ASPECT);
  const [pageImageAspect, setPageImageAspect] = useState<number | null>(null);
  const dragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setScale(el.clientWidth / 360);
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setFrameAspect(el.clientWidth / el.clientHeight);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (interactive) return;
    const stage = stageRef.current;
    if (!stage) return;

    const fit = () => {
      const nodes = [
        ...stage.querySelectorAll<HTMLElement>(".kalvettu-canvas-text"),
      ];
      nodes.forEach((node) => {
        const base = node.dataset.baseFont;
        if (base) node.style.fontSize = `${base}px`;
      });
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.height <= 0) return;
      const safeBottom = stageRect.bottom - stageRect.height * 0.08;
      const overlapsX = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 2 && a.right > b.left + 2;
      const sorted = nodes
        .slice()
        .sort(
          (a, b) =>
            a.getBoundingClientRect().top - b.getBoundingClientRect().top
        );
      sorted.forEach((node) => {
        const rect = node.getBoundingClientRect();
        const nextBelow = sorted
          .map((other) => other.getBoundingClientRect())
          .filter(
            (other) =>
              other.top > rect.top + 8 && overlapsX(rect, other)
          )
          .sort((a, b) => a.top - b.top)[0];
        const limit = Math.min(
          nextBelow ? nextBelow.top - 4 : safeBottom,
          safeBottom
        );
        let size = parseFloat(node.style.fontSize) || 12;
        let guard = 0;
        while (
          node.getBoundingClientRect().bottom > limit &&
          size > 4 &&
          guard++ < 48
        ) {
          size = Math.max(4, Math.round((size - 0.25) * 100) / 100);
          node.style.fontSize = `${size}px`;
        }
      });
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [interactive, scale, design, fillLeaf]);

  const bgTop = design.bgColor ?? "#f7eedb";
  const bgBottom = design.bgGradientTo ?? bgTop;
  const borderColor = design.borderColor ?? "#c9a24b";
  const resolveOpts = { coverTopUrl, coverBottomUrl, media };
  const parchmentSrc = resolveCoverImageSrc(design.parchmentRef, resolveOpts);
  const deitySrc = resolveCoverImageSrc(design.deityRef, resolveOpts);
  const deityPlacement: DeityOverlayPlacement =
    design.deityPlacement ?? "belowBanner";
  const deityDefaults =
    deityPlacement === "aboveBanner"
      ? PARCHMENT_LAYOUT.deityAbove
      : PARCHMENT_LAYOUT.deityBelow;
  const deityTop = design.deityTopPct ?? deityDefaults.topPct;
  const deityWidth = design.deityWidthPct ?? deityDefaults.widthPct;
  const pageImage = dominantPageImage(design);
  const pageImageSrc = pageImage
    ? resolveCoverImageSrc(pageImage.imageRef, resolveOpts)
    : null;

  useEffect(() => {
    setPageImageAspect(null);
    if (!pageImageSrc) return;
    let cancelled = false;
    const measure = new Image();
    measure.onload = () => {
      if (cancelled || !measure.naturalWidth || !measure.naturalHeight) return;
      setPageImageAspect(measure.naturalWidth / measure.naturalHeight);
    };
    measure.src = pageImageSrc;
    return () => {
      cancelled = true;
    };
  }, [pageImageSrc]);

  // A near-full parchment or photo should fill the A5 leaf so contain
  // letterboxing does not leave the same cream margin on every hymn page.
  const showFullArtwork = Boolean(pageImage && pageImageSrc);
  // Profile portraits keep their proportions. Other full-page artwork fills the leaf.
  const keepArtworkAspect = Boolean(preserveArtworkAspect && showFullArtwork);
  const artworkBox =
    keepArtworkAspect && pageImageAspect
      ? containedArtworkBox(pageImageAspect, frameAspect)
      : null;

  return (
    <div
      ref={stageRef}
      onClick={() => interactive && onSelect?.(null)}
      onPointerMove={(e) => {
        if (!interactive || !dragRef.current || !stageRef.current || !onMoveElement) {
          return;
        }
        const rect = (
          artworkBox && artworkRef.current
            ? artworkRef.current
            : stageRef.current
        ).getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dxPct = ((e.clientX - dragRef.current.startClientX) / rect.width) * 100;
        const dyPct = ((e.clientY - dragRef.current.startClientY) / rect.height) * 100;
        const nextX = Math.max(0, Math.min(95, Math.round((dragRef.current.origX + dxPct) * 10) / 10));
        const nextY = Math.max(0, Math.min(95, Math.round((dragRef.current.origY + dyPct) * 10) / 10));
        onMoveElement(dragRef.current.id, nextX, nextY);
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      style={{
        background: keepArtworkAspect
          ? "#f6e8cc"
          : `linear-gradient(180deg, ${bgTop} 0%, ${bgBottom} 100%)`,
        borderColor,
      }}
      className={
        fillLeaf
          ? "relative h-full w-full overflow-hidden select-none"
          : "relative aspect-[148/210] w-full overflow-hidden rounded-lg border-2 select-none"
      }
    >
      {parchmentSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={parchmentSrc}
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
            maxHeight: deityPlacement === "aboveBanner" ? "9%" : "24%",
          }}
        />
      )}

      {/* Subtle inner decorative border */}
      {!parchmentSrc && !showFullArtwork && (
        <div
          className="pointer-events-none absolute inset-2 rounded border opacity-55"
          style={{ borderColor }}
          aria-hidden
        />
      )}

      <div
        ref={artworkRef}
        className={artworkBox ? "absolute" : "contents"}
        style={
          artworkBox
            ? {
                left: `${artworkBox.left}%`,
                top: `${artworkBox.top}%`,
                width: `${artworkBox.width}%`,
                height: `${artworkBox.height}%`,
              }
            : undefined
        }
      >
      {design.elements.map((el) => {
        const isSelected = interactive && selectedId === el.id;
        const commonStyle: React.CSSProperties = {
          position: "absolute",
          left: `${el.x}%`,
          top: `${el.y}%`,
          width: `${el.w}%`,
          zIndex: 2,
          ...(el.kind === "image" && el.h ? { height: `${el.h}%` } : {}),
        };

        const handlePointerDown = (e: React.PointerEvent) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect?.(el.id);
          dragRef.current = {
            id: el.id,
            startClientX: e.clientX,
            startClientY: e.clientY,
            origX: el.x,
            origY: el.y,
          };
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        };

        if (el.kind === "image") {
          const src = resolveCoverImageSrc(el.imageRef, {
            coverTopUrl,
            coverBottomUrl,
            media,
          });
          if (showFullArtwork && pageImage && el.id === pageImage.id && src) {
            return (
              <div
                key={el.id}
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 2,
                }}
                onClick={(e) => {
                  if (!interactive) return;
                  e.stopPropagation();
                  onSelect?.(el.id);
                }}
                onPointerDown={handlePointerDown}
                className={`${
                  interactive ? "cursor-grab active:cursor-grabbing" : ""
                } ${
                  isSelected
                    ? "ring-2 ring-inset ring-maroon-600"
                    : interactive
                      ? "hover:ring-1 hover:ring-inset hover:ring-maroon-400/70"
                      : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt=""
                  draggable={false}
                  className={`h-full w-full ${
                    keepArtworkAspect && !pageImageAspect
                      ? "object-contain"
                      : "object-fill"
                  }`}
                />
              </div>
            );
          }
          return (
            <div
              key={el.id}
              style={commonStyle}
              onClick={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                onSelect?.(el.id);
              }}
              onPointerDown={handlePointerDown}
              className={`flex items-center justify-center ${
                interactive ? "cursor-grab active:cursor-grabbing" : ""
              } ${
                isSelected
                  ? "ring-2 ring-maroon-600 ring-offset-1"
                  : interactive
                    ? "hover:ring-1 hover:ring-maroon-400/70"
                    : ""
              }`}
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt=""
                  draggable={false}
                  className={`h-full w-full ${
                    el.fit === "cover" ? "object-cover" : "object-contain"
                  } ${el.rounded ? "rounded" : ""}`}
                />
              ) : interactive ? (
                <div className="flex h-full w-full items-center justify-center rounded border border-dashed border-stone-400 bg-white/50 p-1 text-center text-[10px] text-stone-500">
                  No image
                </div>
              ) : null}
            </div>
          );
        }

        if (!interactive && !el.text?.trim() && !el.html?.trim()) return null;

        const scaledFont = Math.max(3, (el.fontSize ?? 13) * scale);
        const html = el.html?.trim()
          ? sanitizeTributeHtml(el.html)
          : "";
        return (
          <div
            key={el.id}
            data-base-font={String(scaledFont)}
            style={{
              ...commonStyle,
              fontFamily: resolveKalvettuFontFamily(el.font),
              fontSize: `${scaledFont}px`,
              lineHeight: 1.35,
              color: el.color ?? "#44403c",
              fontWeight: el.bold ? 700 : 400,
              fontStyle: el.italic ? "italic" : "normal",
              textAlign: el.align ?? "center",
            }}
            lang={el.lang}
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onSelect?.(el.id);
            }}
            onPointerDown={handlePointerDown}
            className={`kalvettu-canvas-text whitespace-pre-wrap break-words px-0.5 ${interactive ? "cursor-grab active:cursor-grabbing" : ""} ${
              isSelected
                ? "rounded bg-white/40 ring-2 ring-maroon-600"
                : interactive
                  ? "rounded hover:ring-1 hover:ring-maroon-400/70"
                  : ""
            }`}
          >
            {html ? (
              <div dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              el.text || (interactive && isSelected ? "Type text in inspector…" : "")
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}

/** Online-book A5 leaf used by the designer Preview button. */
export function KalvettuBookLeafPreview({
  open,
  onClose,
  pageFrame = "classic",
  pageNumberPosition = "bottom",
  showPageNumber = true,
  folio,
  pageLabel,
  onPrev,
  onNext,
  canPrev,
  canNext,
  children,
}: {
  open: boolean;
  onClose: () => void;
  pageFrame?: KalvettuPageFrameId;
  pageNumberPosition?: PageNumberPosition;
  showPageNumber?: boolean;
  folio?: string;
  pageLabel?: string;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && canPrev) onPrev?.();
      if (event.key === "ArrowRight" && canNext) onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, onPrev, onNext, canPrev, canNext]);

  if (!open) return null;
  const folioTop = normalizePageNumberPosition(pageNumberPosition) === "top";
  const folioVisible = Boolean(folio) && normalizeShowPageNumber(showPageNumber);
  const showPager = Boolean(onPrev && onNext);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Book page preview"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[34rem] flex-col items-center gap-3"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex w-full items-center justify-between gap-2 text-sm text-white">
          <p>{pageLabel ?? "Online book preview"}</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/40 bg-white/10 px-2.5 py-1 text-xs font-medium hover:bg-white/20"
          >
            Close
          </button>
        </div>
        <div
          className={`book-scroll__sheet kalvettu-sheet relative overflow-hidden kalvettu-page-frame kalvettu-page-frame--${pageFrame}`}
          style={{ height: "min(78vh, 42rem)", width: "auto" }}
        >
          {folioVisible && folioTop && (
            <p className="book-scroll__folio book-scroll__folio--top relative z-10">
              {folio}
            </p>
          )}
          <div className="book-scroll__body relative z-10 h-full">{children}</div>
          {folioVisible && !folioTop && (
            <p className="book-scroll__folio relative z-10">{folio}</p>
          )}
        </div>
        {showPager && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              className="rounded-lg border border-white/40 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-40"
            >
              Previous page
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              className="rounded-lg border border-white/40 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-40"
            >
              Next page
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive Admin Cover Designer (used for both Front Cover and Back Cover / Keethasaram).
 */
export function KalvettuCoverDesigner({
  title,
  subtitle,
  design,
  defaultDesign,
  coverTopUrl,
  coverBottomUrl,
  media,
  visible,
  onToggleVisible,
  onUploadImage,
  onChange,
  startExpanded = false,
  lockOpen = false,
  preserveArtworkAspect = false,
  pageFrame = "classic",
  previewFolio = "00",
  previewContent,
  previewPages,
  canvasPageIndex = 0,
  canvasPageCount = 0,
  canvasPageLabel,
  onCanvasPageChange,
}: {
  title: string;
  subtitle: string;
  design: BookCoverDesign;
  defaultDesign: BookCoverDesign;
  coverTopUrl?: string | null;
  coverBottomUrl?: string | null;
  media: MediaItem[];
  /** Optional "Display in Kalvettu" toggle shown in the card header. */
  visible?: boolean;
  onToggleVisible?: (next: boolean) => void;
  /** Upload any image file from device and return its `media:<id>` ref. */
  onUploadImage?: (file: File) => Promise<string | null>;
  onChange: (next: BookCoverDesign) => void;
  /** Open the A5 canvas immediately (section pages). */
  startExpanded?: boolean;
  /** Keep the canvas open; hide the collapse toggle. */
  lockOpen?: boolean;
  /** Profile page: keep portrait proportions in the canvas and preview. */
  preserveArtworkAspect?: boolean;
  pageFrame?: KalvettuPageFrameId;
  previewFolio?: string;
  /** Book leaf shown by Preview. Leftover guided pages pass the online-book renderer. */
  previewContent?: ReactNode;
  /** Extra biography leaves. Preview can turn through every page. */
  previewPages?: ReactNode[];
  /** Designer pager for automatically split biography leaves. */
  canvasPageIndex?: number;
  canvasPageCount?: number;
  canvasPageLabel?: string;
  onCanvasPageChange?: (index: number) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    design.elements[0]?.id ?? null
  );
  const [expanded, setExpanded] = useState(Boolean(startExpanded || lockOpen));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const previewPageCount = previewPages?.length ?? 0;
  const previewPageIndex =
    previewPageCount > 0
      ? Math.min(previewIndex, previewPageCount - 1)
      : 0;
  const [uploading, setUploading] = useState(false);
  const photoMedia = kalvettuPhotoMedia(media);
  const parchmentFrame = PARCHMENT_FRAME_GALLERY.find(
    (f) => f.src === design.parchmentRef
  );
  const showDeityControls = Boolean(
    design.parchmentRef && parchmentFrame?.neutral !== false
  );

  useEffect(() => {
    if (previewIndex !== previewPageIndex) setPreviewIndex(previewPageIndex);
  }, [previewIndex, previewPageIndex]);

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    targetElementId?: string
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadImage) return;
    setUploading(true);
    try {
      const ref = await onUploadImage(file);
      if (!ref) return;
      if (targetElementId === "parchment") {
        onChange({ ...design, useCustom: true, parchmentRef: ref });
      } else if (targetElementId === "deity") {
        onChange({
          ...design,
          useCustom: true,
          deityRef: ref,
          deityPlacement: design.deityPlacement ?? "belowBanner",
        });
      } else if (targetElementId) {
        updateElement(targetElementId, { imageRef: ref });
      } else {
        addImageElement(ref);
      }
    } finally {
      setUploading(false);
    }
  }

  const selected = design.elements.find((e) => e.id === selectedId) ?? null;

  function updateElement(id: string, patch: Partial<CoverElement>) {
    const syncHeading =
      (id === "back-title-ta" ||
        id === "sec-heading" ||
        id === "front-ta-title") &&
      patch.text !== undefined;
    onChange({
      ...design,
      useCustom: true,
      ...(syncHeading ? { pageTitle: patch.text } : {}),
      elements: design.elements.map((el) =>
        el.id === id ? { ...el, ...patch } : el
      ),
    });
  }

  function removeElement(id: string) {
    const clearingHeading =
      id === "back-title-ta" ||
      id === "sec-heading" ||
      id === "front-ta-title";
    onChange({
      ...design,
      useCustom: true,
      ...(clearingHeading ? { pageTitle: "" } : {}),
      elements: design.elements.filter((el) => el.id !== id),
    });
    if (selectedId === id) setSelectedId(null);
  }

  function moveLayer(id: string, to: "front" | "back") {
    const idx = design.elements.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const item = design.elements[idx];
    const rest = design.elements.filter((e) => e.id !== id);
    onChange({
      ...design,
      useCustom: true,
      elements: to === "front" ? [...rest, item] : [item, ...rest],
    });
  }

  function addTextElement() {
    const id = `txt-${Date.now()}`;
    const el: CoverElement = {
      id,
      kind: "text",
      x: 10,
      y: 45,
      w: 80,
      text: "New text / புதிய உரை",
      fontSize: 14,
      color: "#6b1d2f",
      bold: false,
      align: "center",
      font: "serif",
    };
    onChange({
      ...design,
      useCustom: true,
      elements: [...design.elements, el],
    });
    setSelectedId(id);
    setExpanded(true);
  }

  function addImageElement(imageRef: string) {
    const id = `img-${Date.now()}`;
    const el: CoverElement = {
      id,
      kind: "image",
      x: 25,
      y: 25,
      w: 50,
      h: 25,
      imageRef,
      fit: "contain",
      rounded: true,
    };
    onChange({
      ...design,
      useCustom: true,
      elements: [...design.elements, el],
    });
    setSelectedId(id);
    setExpanded(true);
  }

  return (
    <section
      className={`rounded-xl border p-4 transition ${
        visible === false
          ? "border-stone-200/80 bg-stone-50/80 opacity-80"
          : "border-stone-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onToggleVisible && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-cream-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-maroon-400">
                <input
                  type="checkbox"
                  checked={visible ?? true}
                  onChange={(e) => onToggleVisible(e.target.checked)}
                  className="accent-maroon-700"
                />
                Display in Kalvettu
              </label>
            )}
            <h2 className="font-medium text-maroon-900">{title}</h2>
          </div>
          <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!lockOpen && (
          <button
            type="button"
            onClick={() => {
              if (!design.useCustom) {
                onChange({ ...defaultDesign, useCustom: true });
              }
              setExpanded((v) => !v);
            }}
            className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
          >
            {expanded
              ? "Hide designer"
              : design.useCustom
                ? "Edit custom design"
                : "Customize design"}
          </button>
          )}
          {design.useCustom && (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Reset this cover back to the default layout?")) {
                  return;
                }
                onChange({ ...defaultDesign, useCustom: false });
                setSelectedId(null);
              }}
              className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-50"
            >
              Reset default
            </button>
          )}
        </div>
      </div>

      {!expanded && !lockOpen && (
        <p className="mt-2 text-xs text-stone-500">
          {design.useCustom
            ? `Custom A5 design active (${design.elements.length} elements). Click "Edit custom design" to move or resize images and text.`
            : "Using default automatic A5 layout. Click \"Customize design\" to drag images, resize words, or edit text freely."}
        </p>
      )}

      {(expanded || lockOpen) && previewPages && previewPages.length > 1 && onCanvasPageChange ? (
        <div className="mt-4 space-y-2 rounded-lg border border-maroon-100 bg-cream-50/70 p-3">
          <p className="text-xs font-medium text-maroon-900">
            Biography pages — {previewPages.length} automatic leaves. Click a page to edit it.
          </p>
          <div className="flex flex-wrap gap-2">
            {previewPages.map((page, pageIdx) => {
              const active = pageIdx === canvasPageIndex;
              return (
                <button
                  key={`canvas-page-${pageIdx}`}
                  type="button"
                  onClick={() => onCanvasPageChange(pageIdx)}
                  className={`rounded-md border bg-white p-1 text-left ${
                    active
                      ? "border-maroon-600 ring-2 ring-maroon-200"
                      : "border-stone-200 hover:border-maroon-300"
                  }`}
                  aria-pressed={active}
                  aria-label={`Edit biography page ${pageIdx + 1}`}
                >
                  <div className="pointer-events-none h-[118px] w-[83px] overflow-hidden rounded-sm bg-cream-50">
                    {page}
                  </div>
                  <p className="mt-1 text-center text-[10px] font-medium text-stone-600">
                    Page {pageIdx + 1}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {(expanded || lockOpen) && (
        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
          {/* Left: Live draggable A5 canvas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-stone-500">
                Live A5 Canvas — drag any image or text to reposition
              </p>
              <button
                type="button"
                onClick={() => {
                  setPreviewIndex(0);
                  setPreviewOpen(true);
                }}
                className="rounded-lg border border-maroon-300 bg-white px-2.5 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
              >
                Preview
              </button>
            </div>
            <div className="mx-auto max-w-[260px]">
              <KalvettuCoverCanvas
                design={design}
                coverTopUrl={coverTopUrl}
                coverBottomUrl={coverBottomUrl}
                media={media}
                selectedId={selectedId}
                interactive
                preserveArtworkAspect={preserveArtworkAspect}
                onSelect={setSelectedId}
                onMoveElement={(id, x, y) => updateElement(id, { x, y })}
              />
            </div>
            {canvasPageCount > 1 && onCanvasPageChange ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-stone-600">
                  {canvasPageLabel ??
                    `Biography page ${canvasPageIndex + 1} of ${canvasPageCount}`}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={canvasPageIndex <= 0}
                    onClick={() =>
                      onCanvasPageChange(Math.max(0, canvasPageIndex - 1))
                    }
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                  >
                    Previous page
                  </button>
                  <button
                    type="button"
                    disabled={canvasPageIndex >= canvasPageCount - 1}
                    onClick={() =>
                      onCanvasPageChange(
                        Math.min(canvasPageCount - 1, canvasPageIndex + 1)
                      )
                    }
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                  >
                    Next page
                  </button>
                </div>
              </div>
            ) : null}
            <KalvettuBookLeafPreview
              open={previewOpen}
              onClose={() => setPreviewOpen(false)}
              pageFrame={pageFrame}
              pageNumberPosition={design.pageNumberPosition}
              showPageNumber={design.showPageNumber}
              folio={previewFolio}
              pageLabel={
                previewPageCount > 1
                  ? `Online book preview · Biography ${previewPageIndex + 1} of ${previewPageCount}`
                  : undefined
              }
              onPrev={
                previewPageCount > 1
                  ? () => setPreviewIndex((i) => Math.max(0, i - 1))
                  : undefined
              }
              onNext={
                previewPageCount > 1
                  ? () =>
                      setPreviewIndex((i) =>
                        Math.min(previewPageCount - 1, i + 1)
                      )
                  : undefined
              }
              canPrev={previewPageIndex > 0}
              canNext={previewPageIndex < previewPageCount - 1}
            >
              {previewPageCount > 0
                ? previewPages?.[previewPageIndex]
                : (previewContent ?? (
                    <div className="kalvettu-canvas-leaf h-full w-full">
                      <KalvettuCoverCanvas
                        design={design}
                        coverTopUrl={coverTopUrl}
                        coverBottomUrl={coverBottomUrl}
                        media={media}
                        fillLeaf
                        preserveArtworkAspect={preserveArtworkAspect}
                      />
                    </div>
                  ))}
            </KalvettuBookLeafPreview>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={addTextElement}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-2.5 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
              >
                + Add text
              </button>
              <button
                type="button"
                onClick={() => addImageElement("lamp")}
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-700 hover:bg-stone-50"
              >
                + Add lamp
              </button>
              <button
                type="button"
                onClick={() =>
                  addImageElement(
                    photoMedia[0]
                      ? `media:${photoMedia[0].mediaId}`
                      : DEITY_ART_GALLERY[0].src
                  )
                }
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-700 hover:bg-stone-50"
              >
                + Add image
              </button>
              {onUploadImage && (
                <label className="cursor-pointer rounded-lg border border-maroon-300 bg-white px-2.5 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50">
                  {uploading ? "Uploading…" : "↑ Upload image"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(e) => void handleFileUpload(e)}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <KalvettuPageNumberControls
              showPageNumber={design.showPageNumber}
              pageNumberPosition={design.pageNumberPosition}
              onChange={({ showPageNumber, pageNumberPosition }) =>
                onChange({
                  ...design,
                  useCustom: true,
                  showPageNumber,
                  pageNumberPosition,
                })
              }
            />

            <div className="space-y-2 rounded-lg border border-amber-200/80 bg-amber-50/40 p-2.5 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-stone-700">Parchment</span>
                <select
                  value={design.parchmentRef ?? ""}
                  onChange={(e) => {
                    const parchmentRef = e.target.value || undefined;
                    const frame = PARCHMENT_FRAME_GALLERY.find(
                      (f) => f.src === parchmentRef
                    );
                    onChange({
                      ...design,
                      useCustom: true,
                      parchmentRef,
                      deityRef:
                        frame && !frame.neutral ? undefined : design.deityRef,
                    });
                  }}
                  className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="">No parchment</option>
                  <optgroup label="Built-in frames">
                    {PARCHMENT_FRAME_GALLERY.map((frame) => (
                      <option key={frame.id} value={frame.src}>
                        {frame.label}
                      </option>
                    ))}
                  </optgroup>
                  {photoMedia.length > 0 && (
                    <optgroup label="Uploaded images">
                      {photoMedia.map((m, idx) => (
                        <option
                          key={m.mediaId}
                          value={`media:${m.mediaId}`}
                        >
                          {kalvettuMediaLabel(m, idx)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
              {onUploadImage && (
                <label className="inline-flex cursor-pointer items-center rounded border border-maroon-300 bg-white px-2.5 py-1 text-[11px] font-medium text-maroon-800 hover:bg-maroon-50">
                  {uploading ? "Uploading…" : "↑ Upload parchment"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(e) => void handleFileUpload(e, "parchment")}
                    className="hidden"
                  />
                </label>
              )}

              {showDeityControls && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-medium text-stone-700">
                      Deity on the parchment
                    </span>
                    <select
                      value={design.deityRef ?? ""}
                      onChange={(e) =>
                        onChange({
                          ...design,
                          useCustom: true,
                          deityRef: e.target.value || undefined,
                          deityPlacement: design.deityPlacement ?? "belowBanner",
                        })
                      }
                      className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">No deity</option>
                      <optgroup label="Built-in deities">
                        {DEITY_ART_GALLERY.map((d) => (
                          <option key={d.id} value={d.src}>
                            {d.tamilLabel} — {d.label}
                          </option>
                        ))}
                      </optgroup>
                      {photoMedia.length > 0 && (
                        <optgroup label="Uploaded images">
                          {photoMedia.map((m, idx) => (
                            <option
                              key={m.mediaId}
                              value={`media:${m.mediaId}`}
                            >
                              {kalvettuMediaLabel(m, idx)}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  {onUploadImage && (
                    <label className="inline-flex cursor-pointer items-center rounded border border-maroon-300 bg-white px-2.5 py-1 text-[11px] font-medium text-maroon-800 hover:bg-maroon-50">
                      {uploading ? "Uploading…" : "↑ Upload deity"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploading}
                        onChange={(e) => void handleFileUpload(e, "deity")}
                        className="hidden"
                      />
                    </label>
                  )}
                  {design.deityRef && (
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
                            },
                            {
                              value: "belowBanner" as const,
                              label: "Below banner",
                            },
                          ] as const
                        ).map((opt) => {
                          const active =
                            (design.deityPlacement ?? "belowBanner") ===
                            opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                onChange({
                                  ...design,
                                  useCustom: true,
                                  deityPlacement: opt.value,
                                  deityTopPct: undefined,
                                  deityWidthPct: undefined,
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
                            design.deityWidthPct ??
                            ((design.deityPlacement ?? "belowBanner") ===
                            "aboveBanner"
                              ? PARCHMENT_LAYOUT.deityAbove.widthPct
                              : PARCHMENT_LAYOUT.deityBelow.widthPct)
                          }
                          min={16}
                          max={48}
                          step={1}
                          onChange={(deityWidthPct) =>
                            onChange({
                              ...design,
                              useCustom: true,
                              deityWidthPct,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right: Heading, Background & selected element inspector */}
          <div className="space-y-3 text-xs">
            {/* Editable page heading (updates page title + default title element if present) */}
            <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-stone-700">
                  Page heading / title (editable)
                </span>
                <input
                  type="text"
                  value={
                    design.pageTitle !== undefined
                      ? design.pageTitle
                      : (design.elements.find(
                          (e) =>
                            e.id === "back-title-ta" ||
                            e.id === "sec-heading" ||
                            e.id === "front-ta-title"
                        )?.text ?? "")
                  }
                  onChange={(e) => {
                    const nextHeading = e.target.value;
                    const updatedElements = design.elements.map((el) =>
                      el.id === "back-title-ta" ||
                      el.id === "sec-heading" ||
                      el.id === "front-ta-title"
                        ? { ...el, text: nextHeading }
                        : el
                    );
                    onChange({
                      ...design,
                      useCustom: true,
                      pageTitle: nextHeading,
                      elements: updatedElements,
                    });
                  }}
                  placeholder="Enter custom heading or leave blank to hide…"
                  className="rounded border border-stone-300 px-2 py-1 text-xs text-maroon-900"
                />
              </label>
              {design.elements.some((e) => e.id === "back-title-en") && (
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-stone-700">
                    Sub-heading (editable)
                  </span>
                  <input
                    type="text"
                    value={
                      design.elements.find((e) => e.id === "back-title-en")
                        ?.text ?? ""
                    }
                    onChange={(e) =>
                      updateElement("back-title-en", { text: e.target.value })
                    }
                    placeholder="Enter sub-heading or leave blank to hide…"
                    className="rounded border border-stone-300 px-2 py-1 text-xs text-stone-800"
                  />
                </label>
              )}
            </div>

            {/* Page background & border */}
            <div className="rounded-lg border border-stone-200 bg-cream-50/50 p-3">
              <p className="mb-2 font-medium text-stone-700">Page colors</p>
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-stone-500">Top shade</span>
                  <input
                    type="color"
                    value={design.bgColor ?? "#f7eedb"}
                    onChange={(e) =>
                      onChange({
                        ...design,
                        useCustom: true,
                        bgColor: e.target.value,
                      })
                    }
                    className="h-7 w-full cursor-pointer rounded border border-stone-300"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-stone-500">Bottom shade</span>
                  <input
                    type="color"
                    value={design.bgGradientTo ?? design.bgColor ?? "#efe1c6"}
                    onChange={(e) =>
                      onChange({
                        ...design,
                        useCustom: true,
                        bgGradientTo: e.target.value,
                      })
                    }
                    className="h-7 w-full cursor-pointer rounded border border-stone-300"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-stone-500">Border</span>
                  <input
                    type="color"
                    value={design.borderColor ?? "#c9a24b"}
                    onChange={(e) =>
                      onChange({
                        ...design,
                        useCustom: true,
                        borderColor: e.target.value,
                      })
                    }
                    className="h-7 w-full cursor-pointer rounded border border-stone-300"
                  />
                </label>
              </div>
            </div>

            {/* Elements / Layers list — click any heading, text, or image to edit or remove */}
            <div className="rounded-lg border border-stone-200 bg-white p-2.5">
              <p className="mb-1.5 font-medium text-stone-700">
                Elements on this page ({design.elements.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {design.elements.map((el, i) => {
                  const active = el.id === selectedId;
                  const label =
                    el.kind === "text"
                      ? (el.text?.trim().split("\n")[0] || `Text ${i + 1}`).slice(0, 22)
                      : `Image ${i + 1}`;
                  return (
                    <span
                      key={el.id}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                        active
                          ? "border-maroon-600 bg-maroon-50 font-medium text-maroon-900"
                          : "border-stone-200 bg-stone-50 text-stone-700 hover:border-maroon-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(el.id)}
                        className="max-w-[130px] truncate"
                        title="Select to edit"
                      >
                        {el.kind === "text" ? "T" : "🖼"} {label}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeElement(el.id)}
                        className="ml-0.5 text-stone-400 hover:text-red-600"
                        title="Remove element"
                        aria-label={`Remove ${label}`}
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Selected element editor */}
            {selected ? (
              <div className="space-y-2.5 rounded-lg border border-maroon-200 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-maroon-900">
                    {selected.kind === "text" ? "Selected Text" : "Selected Image"}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveLayer(selected.id, "back")}
                      className="rounded border border-stone-300 px-1.5 py-0.5 text-[10px] text-stone-600 hover:bg-stone-50"
                      title="Send behind other elements"
                    >
                      ↓ Back
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(selected.id, "front")}
                      className="rounded border border-stone-300 px-1.5 py-0.5 text-[10px] text-stone-600 hover:bg-stone-50"
                      title="Bring in front of other elements"
                    >
                      ↑ Front
                    </button>
                    <button
                      type="button"
                      onClick={() => removeElement(selected.id)}
                      className="rounded border border-red-200 px-2 py-0.5 text-[11px] text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {selected.kind === "text" ? (
                  <>
                    <CanvasRichTextField
                      html={selected.html}
                      text={selected.text}
                      wholeBold={Boolean(selected.bold)}
                      wholeItalic={Boolean(selected.italic)}
                      wholeFont={selected.font ?? "serif"}
                      onChange={({ html, text }) =>
                        updateElement(selected.id, { html, text })
                      }
                      onWholeFormat={(patch) =>
                        updateElement(selected.id, patch)
                      }
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <NumberStepper
                        label="Font size"
                        suffix="px"
                        value={selected.fontSize ?? 13}
                        min={4}
                        max={48}
                        step={0.5}
                        onChange={(fontSize) =>
                          updateElement(selected.id, { fontSize })
                        }
                      />
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-stone-500">Color</span>
                        <input
                          type="color"
                          value={selected.color ?? "#5b1524"}
                          onChange={(e) =>
                            updateElement(selected.id, { color: e.target.value })
                          }
                          className="h-7 w-full cursor-pointer rounded border border-stone-300"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["left", "center", "right"] as const).map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => updateElement(selected.id, { align: a })}
                          className={`rounded border px-2 py-0.5 capitalize ${
                            (selected.align ?? "center") === a
                              ? "border-maroon-600 bg-maroon-50 text-maroon-900"
                              : "border-stone-300 text-stone-600"
                          }`}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-stone-500">Image source</span>
                      <select
                        value={selected.imageRef ?? ""}
                        onChange={(e) =>
                          updateElement(selected.id, { imageRef: e.target.value })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="cover-top">Uploaded Top Cover Image</option>
                        <option value="cover-bottom">
                          Uploaded Bottom Cover Image
                        </option>
                        <option value="lamp">Tall brass lamp</option>
                        <option value="lamp-short">Short lamp</option>
                        <option value="incense">Incense sticks</option>
                        <option value="flowers">Flowers</option>
                        <option value="garland">Flower garland</option>
                        <optgroup label="Devotional Art">
                          {DEITY_ART_GALLERY.map((d) => (
                            <option key={d.id} value={d.src}>
                              {d.tamilLabel} — {d.label}
                            </option>
                          ))}
                        </optgroup>
                        {photoMedia.length > 0 && (
                          <optgroup label="Uploaded Memorial Photos">
                            {photoMedia.map((m, idx) => (
                              <option
                                key={m.mediaId}
                                value={`media:${m.mediaId}`}
                              >
                                {kalvettuMediaLabel(m, idx)}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </label>
                    {onUploadImage && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-maroon-300 bg-maroon-50/70 px-2.5 py-1 text-[11px] font-medium text-maroon-800 hover:bg-maroon-100">
                          {uploading ? "Uploading…" : "↑ Upload new image from device"}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploading}
                            onChange={(e) => void handleFileUpload(e, selected.id)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const onlyPageImage =
                              design.elements.filter((el) => el.kind === "image")
                                .length === 1 &&
                              design.elements.every(
                                (el) =>
                                  el.kind === "image" ||
                                  (!el.text?.trim() && !el.html?.trim())
                              );
                            updateElement(selected.id, {
                              x: 0,
                              y: 0,
                              w: 100,
                              h: 100,
                              ...(onlyPageImage
                                ? { fit: "contain" as const, rounded: false }
                                : {}),
                            });
                          }}
                          className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50"
                          title="Expand image to fill 100% width and 100% height of the A5 page"
                        >
                          Fill full page (100%)
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <NumberStepper
                        label="Height"
                        suffix="%"
                        value={selected.h ?? 25}
                        min={5}
                        max={100}
                        step={1}
                        onChange={(h) => updateElement(selected.id, { h })}
                      />
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-stone-500">Fit</span>
                        <select
                          value={selected.fit ?? "contain"}
                          onChange={(e) =>
                            updateElement(selected.id, {
                              fit: e.target.value as "contain" | "cover",
                            })
                          }
                          className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="contain">Fit whole image</option>
                          <option value="cover">Fill box</option>
                        </select>
                      </label>
                    </div>
                  </>
                )}

                {/* Position & size — type a value or use − / + */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <NumberStepper
                    label="X"
                    suffix="%"
                    value={selected.x}
                    min={0}
                    max={95}
                    step={1}
                    onChange={(x) => updateElement(selected.id, { x })}
                  />
                  <NumberStepper
                    label="Y"
                    suffix="%"
                    value={selected.y}
                    min={0}
                    max={95}
                    step={1}
                    onChange={(y) => updateElement(selected.id, { y })}
                  />
                  <NumberStepper
                    label="Width"
                    suffix="%"
                    value={selected.w}
                    min={8}
                    max={100}
                    step={1}
                    onChange={(w) => updateElement(selected.id, { w })}
                  />
                </div>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-stone-300 p-3 text-stone-500">
                Click any text or image on the A5 canvas to edit its wording, font
                size, color, or size. Drag it on the canvas to reposition.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
