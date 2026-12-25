import type {
  BookCoverDesign,
  CoverElement,
  ThothiramSectionData,
} from "@/lib/kalvettu-book-config";
import { DEFAULT_SKANDA_SASHTI_KAVASAM } from "@/lib/skanda-sashti-kavasam-text";

export const KAVASAM_CONTACT_EMAIL = "tamilmarabu.preserve@gmail.com";
export const KAVASAM_HEADING = "ஸ்கந்த சஷ்டி கவசம்";
export const KAVASAM_DEFAULT_FRAME = "/kalvettu/frames/skanda-sashti-ready.jpg";

/** Default Skanda parchment is 3:4. Layout is measured on the painted image. */
export const KAVASAM_DEFAULT_IMAGE_SIZE = { width: 768, height: 1024 } as const;

/**
 * Safe text box on the painted Skanda parchment, below the banner and above
 * the lotus. The contact line sits in the cream under the lotus, or in the
 * letterbox beneath the image when the A5 leaf is taller than the frame.
 */
export const KAVASAM_LEAF_LAYOUT = {
  topPct: 15.2,
  bottomPct: 12.2,
  sidePct: 11,
  fontSize: 12,
  color: "#6b1d2f",
  emailImageBottomPct: 1.15,
} as const;

export type KavasamPaintedRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function kavasamPaintedRect(
  leafWidth: number,
  leafHeight: number,
  imageWidth: number = KAVASAM_DEFAULT_IMAGE_SIZE.width,
  imageHeight: number = KAVASAM_DEFAULT_IMAGE_SIZE.height
): KavasamPaintedRect {
  const safeLeafW = Math.max(1, leafWidth);
  const safeLeafH = Math.max(1, leafHeight);
  const safeImgW = Math.max(1, imageWidth);
  const safeImgH = Math.max(1, imageHeight);
  const scale = Math.min(safeLeafW / safeImgW, safeLeafH / safeImgH);
  const width = safeImgW * scale;
  const height = safeImgH * scale;
  return {
    left: (safeLeafW - width) / 2,
    top: (safeLeafH - height) / 2,
    width,
    height,
  };
}

export function kavasamTextBox(painted: KavasamPaintedRect) {
  return {
    top: painted.top + painted.height * (KAVASAM_LEAF_LAYOUT.topPct / 100),
    left: painted.left + painted.width * (KAVASAM_LEAF_LAYOUT.sidePct / 100),
    width: painted.width * (1 - (KAVASAM_LEAF_LAYOUT.sidePct / 100) * 2),
    height:
      painted.height *
      (1 -
        KAVASAM_LEAF_LAYOUT.topPct / 100 -
        KAVASAM_LEAF_LAYOUT.bottomPct / 100),
  };
}

export function kavasamEmailBox(
  leafHeight: number,
  painted: KavasamPaintedRect,
  emailHeight: number
) {
  const paintedBottom = painted.top + painted.height;
  const gapBelow = leafHeight - paintedBottom;
  if (gapBelow >= emailHeight + 4) {
    return {
      top: paintedBottom + Math.max(2, (gapBelow - emailHeight) / 2),
    };
  }
  return {
    top:
      painted.top +
      painted.height * (1 - KAVASAM_LEAF_LAYOUT.emailImageBottomPct / 100) -
      emailHeight,
  };
}

export function isKavasamBookPage(pageId: string): boolean {
  return (
    pageId === "thothiram-skanthaSashtiKavasam" ||
    pageId.startsWith("thothiram-skanthaSashtiKavasam-flow-")
  );
}

export function kavasamBookPageId(index: number): string {
  return index <= 0
    ? "thothiram-skanthaSashtiKavasam"
    : `thothiram-skanthaSashtiKavasam-flow-${index + 1}`;
}

function canvasPlainText(canvas?: BookCoverDesign | null): string {
  const elements = (canvas?.elements ?? []).filter(
    (el): el is CoverElement =>
      el.kind === "text" && Boolean(el.text?.trim() || el.html?.trim())
  );
  elements.sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  return elements
    .map((el) => (el.text ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

function canvasImageRef(canvas?: BookCoverDesign | null): string | undefined {
  const image = (canvas?.elements ?? []).find(
    (el) => el.kind === "image" && Boolean(el.imageRef?.trim())
  );
  return image?.imageRef?.trim() || canvas?.parchmentRef?.trim() || undefined;
}

function joinFieldText(data?: ThothiramSectionData | null): string {
  const parts = [
    data?.text?.trim() ?? "",
    ...(data?.continuationPages ?? []).map((page) => page.text?.trim() ?? ""),
  ].filter(Boolean);
  return parts.join("\n\n");
}

function joinCanvasText(data?: ThothiramSectionData | null): string {
  const parts = [
    canvasPlainText(data?.formatting?.customCanvas),
    ...(data?.continuationPages ?? []).map((page) =>
      canvasPlainText(page.formatting?.customCanvas)
    ),
  ].filter(Boolean);
  return parts.join("\n\n");
}

/**
 * Collect the full kavasam as one hymn. Saved canvas splits stay readable
 * without rewriting the memorial until the family saves a new wording.
 */
export function collectKavasamText(
  data?: ThothiramSectionData | null
): string {
  const field = joinFieldText(data);
  const canvas = joinCanvasText(data);
  if (data?.formatting?.kavasamFlow && field) return field;
  if (canvas.length >= field.length && canvas) return canvas;
  return field || DEFAULT_SKANDA_SASHTI_KAVASAM;
}

export function collectKavasamImageRef(
  data?: ThothiramSectionData | null
): string {
  return (
    canvasImageRef(data?.formatting?.customCanvas) ||
    (data?.continuationPages ?? [])
      .map((page) => canvasImageRef(page.formatting?.customCanvas))
      .find(Boolean) ||
    data?.formatting?.pageTemplateRef?.trim() ||
    data?.formatting?.imageRef?.trim() ||
    KAVASAM_DEFAULT_FRAME
  );
}

export function splitKavasamFallback(text: string, linesPerPage = 28): string[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines.length === 0) return [""];
  const pages: string[] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage).join("\n").trim());
  }
  return pages.filter(Boolean).length > 0 ? pages.filter(Boolean) : [""];
}
