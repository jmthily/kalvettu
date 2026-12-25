import type { Tribute } from "@/lib/types";
import {
  resolveTributeBookStyle,
  type TributeBookPageStyle,
  type TributesBookConfig,
} from "@/lib/kalvettu-book-config";
import { isHtmlContent, splitTributeAv, stripHtml } from "@/lib/tribute-html";

export interface BookTributePagePart {
  part: 1 | 2;
  totalParts: 1 | 2;
  /** Content slice for this A5 page. */
  content: string;
}

const ONE_PAGE_WEIGHT = 900;

/** Smaller fonts / more columns raise the one-page capacity. */
function onePageWeightForStyle(style?: TributeBookPageStyle): number {
  const font = style?.fontSize ?? 13;
  const cols = style?.columns ?? 1;
  const fontFactor = Math.max(0.55, Math.min(1.45, 13 / Math.max(4, font)));
  const colFactor = cols >= 3 ? 1.55 : cols === 2 ? 1.28 : 1;
  return Math.round(ONE_PAGE_WEIGHT * fontFactor * colFactor);
}

function splitBalancedUnits(units: string[]): [string, string] | null {
  if (units.length < 2) return null;
  const total = units.reduce((sum, u) => sum + u.length, 0);
  const target = total / 2;
  let acc = 0;
  let bestIdx = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < units.length; i++) {
    acc += units[i - 1].length;
    const diff = Math.abs(acc - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  const first = units.slice(0, bestIdx).join("");
  const second = units.slice(bestIdx).join("");
  if (!first.trim() || !second.trim()) return null;
  return [first.trim(), second.trim()];
}

function splitPlainTextInTwo(text: string): [string, string] | null {
  // 1. Prefer paragraph boundaries
  const paras = text.split(/(\n\s*\n)/).reduce<string[]>((out, chunk, i) => {
    if (i % 2 === 0) out.push(chunk);
    else if (out.length) out[out.length - 1] += chunk;
    return out;
  }, []);
  const byPara = splitBalancedUnits(paras);
  if (byPara) return byPara;

  // 2. Fallback to line boundaries
  const lines = text.split(/(?<=\n)/);
  const byLine = splitBalancedUnits(lines);
  if (byLine) return byLine;

  // 3. Fallback to sentence boundaries
  const sentences = text.split(/(?<=[.!?।])\s+/).map((s) => `${s} `);
  const bySentence = splitBalancedUnits(sentences);
  if (bySentence) return bySentence;

  // 4. Last resort: word boundary near midpoint
  const mid = Math.floor(text.length / 2);
  const spaceAfter = text.indexOf(" ", mid);
  const splitAt = spaceAfter !== -1 ? spaceAfter : mid;
  const a = text.slice(0, splitAt).trim();
  const b = text.slice(splitAt).trim();
  return a && b ? [a, b] : null;
}

function splitHtmlTextInTwo(html: string): [string, string] | null {
  // Split at closing block tags while preserving tags intact.
  const blocks = html
    .split(/(?<=<\/(?:p|div|li|blockquote|h[1-6])>|<br\s*\/?>)/i)
    .filter((b) => b.trim().length > 0);
  if (blocks.length >= 2) {
    const balanced = splitBalancedUnits(blocks);
    if (balanced) return balanced;
  }
  // If it's a single large block of HTML, fall back to splitting plain text cleanly.
  const plain = stripHtml(html);
  return splitPlainTextInTwo(plain);
}

/**
 * Paginate a single tribute into 1 or 2 full A5 book pages so every tribute
 * always starts at the top of a fresh page and never spills halfway onto another.
 * `style.pageMode` can force one or two pages; font/columns change the auto threshold.
 */
export function splitTributeForBook(
  tribute: Tribute,
  style?: TributeBookPageStyle
): BookTributePagePart[] {
  const raw = tribute.message ?? "";
  if (!raw.trim()) {
    return [{ part: 1, totalParts: 1, content: raw }];
  }

  const pageMode = style?.pageMode ?? "auto";
  const threshold = onePageWeightForStyle(style);

  if (pageMode === "one") {
    return [{ part: 1, totalParts: 1, content: raw }];
  }

  if (!isHtmlContent(raw)) {
    const lineBreaks = (raw.match(/\n/g) ?? []).length;
    const weight = raw.length + lineBreaks * 45;
    if (pageMode !== "two" && weight <= threshold) {
      return [{ part: 1, totalParts: 1, content: raw }];
    }
    const halves = splitPlainTextInTwo(raw);
    if (!halves) return [{ part: 1, totalParts: 1, content: raw }];
    return [
      { part: 1, totalParts: 2, content: halves[0] },
      { part: 2, totalParts: 2, content: halves[1] },
    ];
  }

  const { textHtml, avHtml } = splitTributeAv(raw);
  const plain = stripHtml(textHtml);
  const imgCount = (textHtml.match(/<img\b/gi) ?? []).length;
  const blockCount = (textHtml.match(/<\/(?:p|div|li|br)\b/gi) ?? []).length;
  const weight =
    plain.length + blockCount * 45 + imgCount * 320 + avHtml.length * 260;

  if (pageMode !== "two" && weight <= threshold) {
    return [{ part: 1, totalParts: 1, content: raw }];
  }

  const avSuffix = avHtml.join("");
  // If text is modest and media pushes it over 1 page, put text on page 1 and media on page 2.
  if (plain.length < 480 && avHtml.length > 0 && textHtml.trim()) {
    return [
      { part: 1, totalParts: 2, content: textHtml },
      { part: 2, totalParts: 2, content: avSuffix },
    ];
  }

  const halves = splitHtmlTextInTwo(textHtml);
  if (!halves) {
    return [{ part: 1, totalParts: 1, content: raw }];
  }

  return [
    { part: 1, totalParts: 2, content: halves[0] },
    {
      part: 2,
      totalParts: 2,
      content: avSuffix ? `${halves[1]}${avSuffix}` : halves[1],
    },
  ];
}

/** Order approved tributes for the online / print Kalvettu book. */
export function orderBookTributes(
  tributes: Tribute[],
  mode?: "all" | "selected" | null,
  selectedIds?: string[] | null
): Tribute[] {
  const approved = tributes.filter((t) => t.approved);
  const bySort = [...approved].sort((a, b) => {
    const ao = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.createdAt.localeCompare(b.createdAt);
  });

  if ((mode ?? "all") !== "selected") return bySort;

  const ids = selectedIds ?? [];
  if (ids.length === 0) return [];

  const map = new Map(bySort.map((t) => [t.tributeId, t]));
  const ordered: Tribute[] = [];
  for (const id of ids) {
    const t = map.get(id);
    if (t) ordered.push(t);
  }
  return ordered;
}

/**
 * Collapse tributes into A5 leaves. Tributes listed together in
 * `sharedPages` share one leaf (stacked); everyone else gets their own.
 */
export function groupTributesIntoLeaves(
  ordered: Tribute[],
  sharedPages?: string[][] | null
): Tribute[][] {
  if (!ordered.length) return [];
  if (!sharedPages?.length) return ordered.map((t) => [t]);

  const inBook = new Set(ordered.map((t) => t.tributeId));
  const byId = new Map(ordered.map((t) => [t.tributeId, t]));

  // Normalize groups: only IDs present in the book, drop singles.
  const groups = sharedPages
    .map((ids) => [
      ...new Set(ids.filter((id) => inBook.has(id))),
    ])
    .filter((ids) => ids.length >= 2);

  const groupKey = new Map<string, number>();
  groups.forEach((ids, idx) => {
    ids.forEach((id) => groupKey.set(id, idx));
  });

  const leaves: Tribute[][] = [];
  const emitted = new Set<number>();

  for (const t of ordered) {
    const g = groupKey.get(t.tributeId);
    if (g == null) {
      leaves.push([t]);
      continue;
    }
    if (emitted.has(g)) continue;
    emitted.add(g);
    // Preserve overall book order within the shared leaf.
    const members = groups[g]
      .map((id) => byId.get(id))
      .filter((x): x is Tribute => Boolean(x))
      .sort(
        (a, b) =>
          ordered.findIndex((x) => x.tributeId === a.tributeId) -
          ordered.findIndex((x) => x.tributeId === b.tributeId)
      );
    leaves.push(members.length ? members : [t]);
  }
  return leaves;
}

/** One A5 Memories & Tributes leaf after grouping and 1-or-2 page split. */
export interface TributeBookLeaf {
  id: string;
  title: string;
  tributes: Tribute[];
  part: 1 | 2;
  totalParts: 1 | 2;
  /** Sliced message for a single-tribute leaf. Shared leaves use each tribute's first part. */
  content?: string;
  shared: boolean;
}

/**
 * Flatten book tributes into the same A5 leaves as online Kalvettu book view:
 * shared pages stay one leaf, and a long tribute can continue onto a second page.
 */
export function listTributeBookLeaves(
  ordered: Tribute[],
  cfg?: TributesBookConfig | null
): TributeBookLeaf[] {
  const grouped = groupTributesIntoLeaves(ordered, cfg?.sharedPages);
  const result: TributeBookLeaf[] = [];

  grouped.forEach((leafTributes) => {
    if (leafTributes.length > 1) {
      const names = leafTributes
        .map((t) => {
          const s = resolveTributeBookStyle(cfg, t.tributeId);
          return s.fromName?.trim() || t.name?.trim() || "Tribute";
        })
        .slice(0, 3);
      const title =
        names.length <= 2
          ? names.join(" · ")
          : `${names[0]} · ${names[1]} +${names.length - 2}`;
      result.push({
        id: `tribute-shared-${leafTributes.map((t) => t.tributeId).join("+")}`,
        title,
        tributes: leafTributes,
        part: 1,
        totalParts: 1,
        shared: true,
      });
      return;
    }

    const t = leafTributes[0];
    const tStyle = resolveTributeBookStyle(cfg, t.tributeId);
    const parts = splitTributeForBook(t, tStyle);
    const tributeIndex = ordered.findIndex((x) => x.tributeId === t.tributeId);
    const displayFrom = tStyle.fromName?.trim() || t.name?.trim() || "Tribute";
    const baseTitle =
      ordered.length === 1 ? displayFrom : `Tribute ${tributeIndex + 1}`;
    parts.forEach((partSlice) => {
      result.push({
        id:
          partSlice.totalParts === 1
            ? `tribute-${t.tributeId}`
            : `tribute-${t.tributeId}-p${partSlice.part}`,
        title:
          partSlice.part === 2 ? `${baseTitle} (cont.)` : baseTitle,
        tributes: [t],
        part: partSlice.part,
        totalParts: partSlice.totalParts,
        content: partSlice.content,
        shared: false,
      });
    });
  });

  return result;
}

/** Find which shared-page partners a tribute has (excluding itself). */
export function sharedPagePartners(
  tributeId: string,
  sharedPages?: string[][] | null
): string[] {
  if (!sharedPages?.length) return [];
  for (const ids of sharedPages) {
    if (ids.includes(tributeId)) {
      return ids.filter((id) => id !== tributeId);
    }
  }
  return [];
}

/**
 * Connect `tributeId` onto the same A5 page as `partnerId`.
 * Pass partnerId null to put the tribute on its own page again.
 */
export function connectTributePages(
  sharedPages: string[][] | null | undefined,
  tributeId: string,
  partnerId: string | null
): string[][] {
  // Strip tributeId from every existing group first.
  let next = (sharedPages ?? [])
    .map((ids) => ids.filter((id) => id !== tributeId))
    .filter((ids) => ids.length >= 2);

  if (!partnerId || partnerId === tributeId) return next;

  // Also ensure partner isn't duplicated awkwardly — join into partner's group
  // or start a new pair.
  const partnerGroupIdx = next.findIndex((ids) => ids.includes(partnerId));
  if (partnerGroupIdx >= 0) {
    next = next.map((ids, i) =>
      i === partnerGroupIdx ? [...ids, tributeId] : ids
    );
  } else {
    next = [...next, [partnerId, tributeId]];
  }
  return next;
}
