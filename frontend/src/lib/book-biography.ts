import { isHtmlContent, stripHtml } from "@/lib/tribute-html";
import type { SectionPageStyle } from "@/lib/kalvettu-book-config";

const FIRST_PAGE_WEIGHT = 920;
const NEXT_PAGE_WEIGHT = 920;

export function isBiographyBookPage(pageId: string): boolean {
  return pageId === "bio" || /^bio-p\d+$/.test(pageId);
}

export function biographyBookPageId(index: number): string {
  return index <= 0 ? "bio" : `bio-p${index + 1}`;
}

function pageWeights(style?: SectionPageStyle | null): {
  first: number;
  rest: number;
} {
  const font = style?.fontSize ?? 16;
  const fontFactor = Math.max(0.55, Math.min(1.45, 16 / Math.max(4, font)));
  return {
    first: Math.round(FIRST_PAGE_WEIGHT * fontFactor),
    rest: Math.round(NEXT_PAGE_WEIGHT * fontFactor),
  };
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

  for (const block of blocks) {
    const pieces = explodeOversizedBlock(block, capacity);
    for (const piece of pieces) {
      const pieceWeight = blockWeight(piece);
      if (current.length > 0 && weight + pieceWeight > capacity) {
        flush();
      }
      current.push(piece);
      weight += pieceWeight;
    }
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
  if (!isHtmlContent(raw)) {
    return packBlocks(
      raw
        .split(/\n{2,}/)
        .map((para) => para.trim())
        .filter(Boolean),
      first,
      rest
    );
  }
  return packBlocks(splitHtmlBlocks(raw), first, rest);
}
