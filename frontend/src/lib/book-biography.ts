import { isHtmlContent, stripHtml } from "@/lib/tribute-html";
import {
  resolveKalvettuFontFamily,
  type CoverElement,
  type SectionPageStyle,
} from "@/lib/kalvettu-book-config";

const FIRST_PAGE_WEIGHT = 920;
const NEXT_PAGE_WEIGHT = 920;
const CANVAS_PAGE_WEIGHT = 740;

export type BiographyTextBox = {
  x: number;
  y: number;
  w: number;
  fontSize: number;
  color: string;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
};

export type BiographyLeafLayout = {
  fromCanvas: boolean;
  heading: BiographyTextBox | null;
  body: BiographyTextBox;
};

function textBoxFromElement(
  el: CoverElement | undefined,
  fallback: BiographyTextBox
): BiographyTextBox {
  if (!el) return fallback;
  return {
    x: el.x ?? fallback.x,
    y: el.y ?? fallback.y,
    w: el.w ?? fallback.w,
    fontSize: el.fontSize ?? fallback.fontSize,
    color: el.color ?? fallback.color,
    fontFamily: resolveKalvettuFontFamily(el.font ?? "serif"),
    bold: Boolean(el.bold),
    italic: Boolean(el.italic),
    align: el.align ?? fallback.align,
  };
}

const DEFAULT_HEADING_BOX: BiographyTextBox = {
  x: 8,
  y: 5,
  w: 84,
  fontSize: 16,
  color: "#6b1d2f",
  fontFamily: resolveKalvettuFontFamily("serif"),
  bold: true,
  italic: false,
  align: "center",
};

const DEFAULT_BODY_BOX: BiographyTextBox = {
  x: 8,
  y: 14,
  w: 84,
  fontSize: 12.5,
  color: "#44403c",
  fontFamily: resolveKalvettuFontFamily("serif"),
  bold: false,
  italic: false,
  align: "left",
};

/** Layout shared by every biography leaf once the designer canvas is saved. */
export function biographyLeafLayout(
  style?: SectionPageStyle | null
): BiographyLeafLayout {
  const canvas = style?.customCanvas;
  const headingEl = canvas?.elements?.find((el) => el.id === "sec-heading");
  const bodyEl = canvas?.elements?.find((el) => el.id === "sec-body");
  if (!canvas?.elements?.length || !bodyEl) {
    return {
      fromCanvas: false,
      heading: null,
      body: DEFAULT_BODY_BOX,
    };
  }
  return {
    fromCanvas: true,
    heading: headingEl
      ? textBoxFromElement(headingEl, DEFAULT_HEADING_BOX)
      : style?.showHeading === false
        ? null
        : DEFAULT_HEADING_BOX,
    body: textBoxFromElement(bodyEl, DEFAULT_BODY_BOX),
  };
}

export function isBiographyBookPage(pageId: string): boolean {
  return pageId === "bio" || /^bio-p\d+$/.test(pageId);
}

export function joinBiographyBookChunks(
  chunks: string[],
  html: boolean
): string {
  return html ? chunks.join("") : chunks.join("\n\n");
}

export function biographyBookPageId(index: number): string {
  return index <= 0 ? "bio" : `bio-p${index + 1}`;
}

function pageWeights(style?: SectionPageStyle | null): {
  first: number;
  rest: number;
} {
  const layout = biographyLeafLayout(style);
  if (!layout.fromCanvas) {
    const font = style?.fontSize ?? 16;
    const fontFactor = Math.max(0.55, Math.min(1.45, 16 / Math.max(4, font)));
    return {
      first: Math.round(FIRST_PAGE_WEIGHT * fontFactor),
      rest: Math.round(NEXT_PAGE_WEIGHT * fontFactor),
    };
  }
  const fontSize = Math.max(4, layout.body.fontSize);
  const fontRatio = 12 / fontSize;
  const fontFactor =
    fontSize <= 12
      ? Math.max(0.55, Math.min(1.45, fontRatio))
      : Math.max(0.32, Math.min(1, fontRatio ** 1.9));
  const widthFactor = Math.max(0.4, Math.min(1.25, layout.body.w / 84));
  const usableHeight = Math.max(35, 93 - layout.body.y);
  const heightFactor = Math.max(0.32, Math.min(1.2, (usableHeight / 79) * 0.96));
  const weight = Math.round(
    CANVAS_PAGE_WEIGHT * fontFactor * widthFactor * heightFactor
  );
  return { first: weight, rest: weight };
}

function blockHasContent(html: string): boolean {
  return Boolean(
    stripHtml(html) ||
      /<img\b/i.test(html) ||
      /<(?:audio|video)\b/i.test(html)
  );
}

function blockWeight(html: string): number {
  const plain = stripHtml(html);
  const breaks = (html.match(/<br\s*\/?>/gi) ?? []).length;
  const imgs = (html.match(/<img\b/gi) ?? []).length;
  const media = (html.match(/<(?:audio|video)\b/gi) ?? []).length;
  if (!plain && !imgs && !media) return 18;
  return plain.length + breaks * 36 + imgs * 280 + media * 220 + 12;
}

export function splitBiographyBlocks(content: string): string[] {
  const raw = content?.trim() ?? "";
  if (!raw) return [];
  if (!isHtmlContent(raw)) {
    return raw
      .split(/\n{2,}/)
      .map((para) => para.trim())
      .filter(Boolean);
  }
  return splitHtmlBlocks(raw);
}

export function wrapBiographyBlock(block: string, inner: string): string {
  return wrapLike(block, inner);
}

function splitHtmlBlocks(html: string): string[] {
  const blocks = html
    .split(
      /(?<=<\/(?:p|div|li|blockquote|h[1-6]|figure|ul|ol)>)/i
    )
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && blockHasContent(part));
  return blocks.length > 0 ? blocks : [html.trim()].filter(Boolean);
}

function wrapLike(block: string, inner: string): string {
  const match =
    /^(<(p|div|li|blockquote|h[1-6])\b[^>]*>)([\s\S]*)(<\/\2>)$/i.exec(
      block.trim()
    );
  if (match) return `${match[1]}${inner}${match[4]}`;
  return `<p>${inner}</p>`;
}

function splitPlainAtWeight(text: string, capacity: number): string[] {
  const chunks: string[] = [];
  let rest = text.trim();
  while (rest.length > capacity) {
    const window = rest.slice(0, capacity + 1);
    const para = window.lastIndexOf("\n\n");
    const line = window.lastIndexOf("\n");
    const sentence = Math.max(
      window.lastIndexOf(". "),
      window.lastIndexOf("? "),
      window.lastIndexOf("! "),
      window.lastIndexOf("। ")
    );
    const space = window.lastIndexOf(" ");
    const cut =
      para >= capacity * 0.45
        ? para
        : line >= capacity * 0.45
          ? line
          : sentence >= capacity * 0.45
            ? sentence + 1
            : space >= capacity * 0.45
              ? space
              : capacity;
    const head = rest.slice(0, cut).trim();
    const tail = rest.slice(cut).trim();
    if (!head || !tail) break;
    chunks.push(head);
    rest = tail;
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function explodeOversizedBlock(block: string, capacity: number): string[] {
  if (blockWeight(block) <= capacity) return [block];
  const plain = stripHtml(block);
  if (!plain) return [block];
  const parts = splitPlainAtWeight(plain, Math.max(80, capacity - 12));
  if (parts.length < 2) return [block];
  if (isHtmlContent(block)) {
    return parts.map((part) => wrapLike(block, part));
  }
  return parts;
}

function packBlocks(blocks: string[], first: number, rest: number): string[] {
  const pages: string[] = [];
  let current: string[] = [];
  let weight = 0;
  let capacity = first;

  const flush = () => {
    if (current.length === 0) return;
    pages.push(current.join(""));
    current = [];
    weight = 0;
    capacity = rest;
  };

  const queue = [...blocks];

  while (queue.length > 0) {
    const piece = queue.shift() as string;
    const exploded = explodeOversizedBlock(piece, capacity);
    if (exploded.length > 1) {
      queue.unshift(...exploded);
      continue;
    }
    const pieceWeight = blockWeight(piece);
    if (current.length > 0 && weight + pieceWeight > capacity) {
      const remaining = capacity - weight;
      if (remaining >= 100 && pieceWeight > remaining) {
        const split = explodeOversizedBlock(piece, remaining);
        if (
          split.length > 1 &&
          blockWeight(split[0]) <= remaining
        ) {
          queue.unshift(...split);
          continue;
        }
      }
      flush();
    }
    current.push(piece);
    weight += pieceWeight;
  }
  flush();
  return pages.length > 0 ? pages : [""];
}

/**
 * Split a biography into A5 book leaves. Paragraph and block tags stay intact
 * so HTML formatting and images continue onto the following pages.
 */
export function splitBiographyForBook(
  content: string,
  style?: SectionPageStyle | null
): string[] {
  const raw = content?.trim() ?? "";
  if (!raw) return [""];
  const { first, rest } = pageWeights(style);
  return packBlocks(splitBiographyBlocks(raw), first, rest);
}
