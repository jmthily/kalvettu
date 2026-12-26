import type { Tribute } from "@/lib/types";
import {
  resolveTributeBookStyle,
  type TributeBookPageStyle,
  type TributesBookConfig,
} from "@/lib/kalvettu-book-config";
import {
  isHtmlContent,
  sanitizeTributeHtml,
  splitTributeAv,
  stripHtml,
} from "@/lib/tribute-html";

export interface BookTributePagePart {
  part: number;
  totalParts: number;
  /** Content slice for this A5 page. */
  content: string;
}

const ONE_PAGE_WEIGHT = 900;
export const TRIBUTE_A5_PROBE_WIDTH = Math.round((148 / 25.4) * 96);
const A5_PROBE_WIDTH = TRIBUTE_A5_PROBE_WIDTH;
const A5_PROBE_HEIGHT = Math.round((210 / 25.4) * 96);
const PAGE_FIT_SLACK = 10;

/** Smaller starting fonts raise the one-page capacity. Columns are ignored. */
function onePageWeightForStyle(style?: TributeBookPageStyle): number {
  const font = style?.fontSize ?? 13;
  const fontFactor = Math.max(0.55, Math.min(1.45, 13 / Math.max(4, font)));
  return Math.round(ONE_PAGE_WEIGHT * fontFactor);
}

function tributeWeight(raw: string): number {
  if (!isHtmlContent(raw)) {
    const lineBreaks = (raw.match(/\n/g) ?? []).length;
    return raw.length + lineBreaks * 45;
  }
  const { textHtml, avHtml } = splitTributeAv(raw);
  const plain = stripHtml(textHtml);
  const imgCount = (textHtml.match(/<img\b/gi) ?? []).length;
  const blockCount = (textHtml.match(/<\/(?:p|div|li|br)\b/gi) ?? []).length;
  return plain.length + blockCount * 45 + imgCount * 320 + avHtml.length * 260;
}

function plainParagraphs(text: string): string[] {
  const paras = text.split(/(\n\s*\n)/).reduce<string[]>((out, chunk, i) => {
    if (i % 2 === 0) out.push(chunk);
    else if (out.length) out[out.length - 1] += chunk;
    return out;
  }, []);
  if (paras.length >= 2) return paras.filter((p) => p.trim());
  const lines = text.split(/(?<=\n)/).filter((line) => line.trim());
  if (lines.length >= 2) return lines;
  const sentences = text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length >= 2) return sentences.map((s) => `${s} `);
  return [text];
}

function htmlBlocks(html: string): string[] {
  const blocks = html
    .split(/(?<=<\/(?:p|div|li|blockquote|h[1-6])>|<br\s*\/?>)/i)
    .filter((b) => b.trim().length > 0);
  if (blocks.length >= 2) return blocks.flatMap(splitHtmlMediaUnits);
  // Keep photos. stripHtml() drops <img>, which hid image-only and image+voice tributes.
  if (/<(?:img|audio|video)\b/i.test(html)) return splitHtmlMediaUnits(html);
  return plainParagraphs(stripHtml(html));
}

/** Pull each photo out as its own unit so a bare <img> is not lost. */
function splitHtmlMediaUnits(html: string): string[] {
  const parts = html
    .split(/(<img\b[^>]*>)/gi)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length ? parts : [html];
}

function tributeImageTags(html: string): string[] {
  return html.match(/<img\b[^>]*>/gi) ?? [];
}

/** Photos with no written words and no recording — each photo gets its own leaf. */
export function imageOnlyTributeImages(raw: string): string[] | null {
  if (!isHtmlContent(raw)) return null;
  const { textHtml, avHtml } = splitTributeAv(raw);
  if (avHtml.length) return null;
  if (stripHtml(textHtml).length) return null;
  const images = tributeImageTags(textHtml);
  return images.length ? images : null;
}

/**
 * Photos plus a recording and no written words.
 * The first leaf keeps the first photo with the recording; extra photos follow.
 */
export function imageAndRecordingTribute(raw: string): string[] | null {
  if (!isHtmlContent(raw)) return null;
  const { textHtml, avHtml } = splitTributeAv(raw);
  if (!avHtml.length) return null;
  if (stripHtml(textHtml).length) return null;
  const images = tributeImageTags(textHtml);
  if (!images.length) return null;
  const av = avHtml.join("");
  return images.map((img, index) => (index === 0 ? `${img}${av}` : img));
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function unitPlain(unit: string, html: boolean): string {
  return (html ? stripHtml(unit) : unit).replace(/\s+/g, " ").trim();
}

function unitIsEmpty(unit: string, html: boolean): boolean {
  if (/<(?:img|audio|video)\b/i.test(unit)) return false;
  return unitPlain(unit, html).length === 0;
}

function wrapPlainSlice(text: string, html: boolean): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return html ? `<p>${escapeHtmlText(trimmed)}</p>` : trimmed;
}

function tributeUnits(raw: string): { html: boolean; units: string[] } {
  if (!isHtmlContent(raw)) {
    return {
      html: false,
      units: plainParagraphs(raw).filter((unit) => !unitIsEmpty(unit, false)),
    };
  }
  const { textHtml, avHtml } = splitTributeAv(raw);
  const units = htmlBlocks(textHtml).filter((unit) => !unitIsEmpty(unit, true));
  const av = avHtml.join("");
  if (av) units.push(av);
  return { html: true, units: units.length ? units : [raw] };
}

function joinUnits(units: string[], html: boolean): string {
  return units.join(html ? "" : "").trim();
}

let measureHost: HTMLDivElement | null = null;

function getMeasureBody(): HTMLDivElement | null {
  if (typeof document === "undefined") return null;
  if (!measureHost) {
    measureHost = document.createElement("div");
    measureHost.setAttribute("aria-hidden", "true");
    measureHost.style.cssText = [
      "position:fixed",
      "left:-12000px",
      "top:0",
      `width:${A5_PROBE_WIDTH}px`,
      `height:${A5_PROBE_HEIGHT}px`,
      "pointer-events:none",
      "opacity:0",
      "overflow:hidden",
    ].join(";");
    document.body.appendChild(measureHost);
  }
  measureHost.replaceChildren();
  const body = document.createElement("div");
  body.className = "kalvettu-tribute-leaf";
  body.style.cssText = [
    "box-sizing:border-box",
    "width:100%",
    "height:100%",
    "padding:28px 32px 36px",
    "overflow:hidden",
  ].join(";");
  measureHost.appendChild(body);
  return body;
}

function renderProbeTribute(
  body: HTMLDivElement,
  tribute: Tribute,
  style: TributeBookPageStyle | undefined,
  content: string,
  continuation: boolean,
  reserveContinued = true
) {
  const fontSize = style?.fontSize ?? 13;
  const fromFont = style?.fromFontSize ?? Math.max(5, Math.round(fontSize * 1.05));
  const metaFont = style?.metaFontSize ?? Math.max(4, Math.round(fontSize * 0.85));
  const fromName = style?.fromName?.trim() || tribute.name?.trim() || "Tribute";
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;flex-direction:column;min-height:0;";
  const heading = document.createElement("p");
  heading.style.cssText = `margin:0 0 6px;font-weight:700;font-size:${fromFont}px;line-height:1.25;`;
  heading.textContent = continuation
    ? `Continued · ${fromName}`
    : `Tribute from ${fromName}`;
  wrap.appendChild(heading);
  if (!continuation && style?.showMeta !== false) {
    const meta = document.createElement("p");
    meta.style.cssText = `margin:0 0 6px;font-size:${metaFont}px;line-height:1.3;`;
    meta.textContent = [tribute.relationship, tribute.location]
      .filter((bit) => Boolean(bit?.trim()))
      .join(" · ");
    if (meta.textContent) wrap.appendChild(meta);
  }
  const text = document.createElement("div");
  text.style.cssText = [
    `font-size:${fontSize}px`,
    fontSize <= 11 ? "line-height:1.35" : "line-height:1.45",
  ].join(";");
  const inner = document.createElement("div");
  inner.className = "tribute-content";
  if (isHtmlContent(content)) {
    inner.innerHTML = sanitizeTributeHtml(content);
    const hasAv = /<(?:audio|video)\b/i.test(content);
    inner.querySelectorAll("img").forEach((img) => {
      img.style.width = hasAv ? "auto" : "100%";
      img.style.maxWidth = "100%";
      img.style.height = "auto";
      img.style.maxHeight = hasAv ? "280px" : "58%";
      img.style.objectFit = "contain";
      if (!img.getAttribute("src") || img.naturalHeight === 0) {
        img.style.minHeight = "140px";
      }
    });
  } else {
    inner.style.whiteSpace = "pre-wrap";
    inner.textContent = content;
  }
  text.appendChild(inner);
  wrap.appendChild(text);
  if (reserveContinued) {
    const continued = document.createElement("p");
    continued.style.cssText =
      "margin:8px 0 0;text-align:right;font-size:11px;font-style:italic;";
    continued.textContent = "Continued on next page →";
    wrap.appendChild(continued);
  }
  body.appendChild(wrap);
}

function probeFits(body: HTMLDivElement): boolean {
  if (body.scrollHeight > body.clientHeight + PAGE_FIT_SLACK) return false;
  const bodyRect = body.getBoundingClientRect();
  const last = body.lastElementChild as HTMLElement | null;
  if (
    last &&
    last.getBoundingClientRect().bottom > bodyRect.bottom + PAGE_FIT_SLACK
  ) {
    return false;
  }
  return ![...body.querySelectorAll<HTMLElement>(".tribute-content")].some(
    (el) =>
      el.scrollWidth > el.clientWidth + PAGE_FIT_SLACK ||
      el.scrollHeight > el.clientHeight + PAGE_FIT_SLACK
  );
}

function tributeSliceFits(
  tribute: Tribute,
  style: TributeBookPageStyle | undefined,
  content: string,
  continuation: boolean
): boolean | null {
  const body = getMeasureBody();
  if (!body) return null;
  body.replaceChildren();
  renderProbeTribute(body, tribute, style, content, continuation);
  return probeFits(body);
}

function sharedTributesFit(
  tributes: Tribute[],
  styleOf: (tribute: Tribute) => TributeBookPageStyle
): boolean | null {
  const body = getMeasureBody();
  if (!body) return null;
  body.replaceChildren();
  tributes.forEach((tribute, index) => {
    if (index > 0) {
      const rule = document.createElement("div");
      rule.style.cssText =
        "border-top:1px solid rgba(214,211,209,0.8);margin:8px 0;";
      body.appendChild(rule);
    }
    renderProbeTribute(
      body,
      tribute,
      styleOf(tribute),
      tribute.message ?? "",
      false,
      false
    );
  });
  return probeFits(body);
}

function largestFittingPrefix(
  unit: string,
  html: boolean,
  fitsContent: (content: string) => boolean
): { head: string; tail: string } | null {
  const words = unitPlain(unit, html).split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  let lo = 1;
  let hi = words.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const head = wrapPlainSlice(words.slice(0, mid).join(" "), html);
    if (head && fitsContent(head)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best <= 0) return null;
  const head = wrapPlainSlice(words.slice(0, best).join(" "), html);
  const tail = wrapPlainSlice(words.slice(best).join(" "), html);
  return head && tail ? { head, tail } : null;
}

function packUnitsIntoPages(
  tribute: Tribute,
  style: TributeBookPageStyle | undefined,
  html: boolean,
  units: string[]
): string[] {
  const threshold = onePageWeightForStyle(style);
  const pages: string[] = [];
  let current: string[] = [];

  const fits = (nextUnits: string[], continuation: boolean) => {
    const content = joinUnits(nextUnits, html);
    if (!content) return true;
    const measured = tributeSliceFits(tribute, style, content, continuation);
    if (measured != null) return measured;
    return tributeWeight(content) <= threshold;
  };

  const flush = () => {
    if (!current.length) return;
    const slice = joinUnits(current, html);
    if (slice && !unitIsEmpty(slice, html)) pages.push(slice);
    current = [];
  };

  const queue = units.filter((unit) => !unitIsEmpty(unit, html));
  while (queue.length) {
    const unit = queue.shift() ?? "";
    if (unitIsEmpty(unit, html)) continue;
    const continuation = pages.length > 0;
    if (fits([...current, unit], continuation)) {
      current.push(unit);
      continue;
    }
    if (current.length) {
      const filled = largestFittingPrefix(unit, html, (head) =>
        fits([...current, head], continuation)
      );
      if (filled) {
        current.push(filled.head);
        flush();
        queue.unshift(filled.tail);
        continue;
      }
      flush();
      queue.unshift(unit);
      continue;
    }
    const filled = largestFittingPrefix(unit, html, (head) =>
      fits([head], continuation)
    );
    if (filled) {
      pages.push(filled.head);
      queue.unshift(filled.tail);
      continue;
    }
    current.push(unit);
    flush();
  }
  flush();
  return pages.length ? pages : [joinUnits(units, html)];
}

/**
 * Paginate a single tribute onto as many A5 pages as it needs.
 * Overflow continues onto the next leaf instead of shrinking onto one page.
 */
export function splitTributeForBook(
  tribute: Tribute,
  style?: TributeBookPageStyle
): BookTributePagePart[] {
  const raw = tribute.message ?? "";
  if (!raw.trim()) {
    return [{ part: 1, totalParts: 1, content: raw }];
  }

  const imageOnly = imageOnlyTributeImages(raw);
  if (imageOnly) {
    return imageOnly.map((content, index) => ({
      part: index + 1,
      totalParts: imageOnly.length,
      content,
    }));
  }

  const imageAndVoice = imageAndRecordingTribute(raw);
  if (imageAndVoice) {
    return imageAndVoice.map((content, index) => ({
      part: index + 1,
      totalParts: imageAndVoice.length,
      content,
    }));
  }

  const { html, units } = tributeUnits(raw);
  const slices = packUnitsIntoPages(tribute, style, html, units);
  const totalParts = slices.length;
  return slices.map((content, index) => ({
    part: index + 1,
    totalParts,
    content,
  }));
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

/** One A5 Memories & Tributes leaf after grouping and overflow pagination. */
export interface TributeBookLeaf {
  id: string;
  title: string;
  tributes: Tribute[];
  part: number;
  totalParts: number;
  /** Sliced message for a single-tribute leaf. Shared leaves use each tribute's first part. */
  content?: string;
  shared: boolean;
  /** Body size grown to fill the A5 leaf when the Defaults size leaves it sparse. */
  fillFontSize?: number;
  /** Photo-only leaf: the image fills the A5 page. */
  imageOnly?: boolean;
  /** Photo and recording share this leaf. */
  fitMedia?: boolean;
}

const TRIBUTE_FILL_MAX_FONT = 16;

function styleWithBodyFont(
  style: TributeBookPageStyle,
  fontSize: number
): TributeBookPageStyle {
  const base = Math.max(4, style.fontSize ?? 13);
  const ratio = fontSize / base;
  return {
    ...style,
    fontSize,
    fromFontSize:
      style.fromFontSize != null
        ? Math.round(style.fromFontSize * ratio * 2) / 2
        : style.fromFontSize,
    metaFontSize:
      style.metaFontSize != null
        ? Math.round(style.metaFontSize * ratio * 2) / 2
        : style.metaFontSize,
  };
}

function largestFittingFillFont(
  baseFont: number,
  fitsAt: (fontSize: number) => boolean | null
): number {
  const minFont = Math.max(4, baseFont);
  const minFits = fitsAt(minFont);
  if (minFits == null || minFits === false) return minFont;
  let lo = minFont;
  let hi = Math.max(minFont, TRIBUTE_FILL_MAX_FONT);
  if (fitsAt(hi) === true) return hi;
  for (let i = 0; i < 8; i++) {
    const mid = Math.round(((lo + hi) / 2) * 4) / 4;
    if (mid <= lo || mid >= hi) break;
    if (fitsAt(mid) === false) hi = mid;
    else lo = mid;
  }
  return lo;
}

/** Grow Defaults body size so a tribute leaf fills the A5 page without overflowing. */
export function fitTributeBookStyleForLeaf(
  tribute: Tribute,
  style: TributeBookPageStyle,
  content: string,
  continuation: boolean
): TributeBookPageStyle {
  const base = style.fontSize ?? 13;
  const fill = largestFittingFillFont(base, (fontSize) =>
    tributeSliceFits(
      tribute,
      styleWithBodyFont(style, fontSize),
      content,
      continuation
    )
  );
  return styleWithBodyFont(style, fill);
}

function fitSharedTributeFillFont(
  tributes: Tribute[],
  styleOf: (tribute: Tribute) => TributeBookPageStyle
): number {
  const base = Math.max(
    4,
    ...tributes.map((tribute) => styleOf(tribute).fontSize ?? 13)
  );
  return largestFittingFillFont(base, (fontSize) =>
    sharedTributesFit(tributes, (tribute) =>
      styleWithBodyFont(styleOf(tribute), fontSize)
    )
  );
}

export function tributeLeafRenderStyle(
  leaf: TributeBookLeaf,
  style: TributeBookPageStyle
): TributeBookPageStyle {
  if (leaf.fillFontSize == null) return style;
  return styleWithBodyFont(style, leaf.fillFontSize);
}

function pushSingleTributeLeaves(
  result: TributeBookLeaf[],
  ordered: Tribute[],
  tribute: Tribute,
  cfg?: TributesBookConfig | null
) {
  const tStyle = resolveTributeBookStyle(cfg, tribute.tributeId);
  const parts = splitTributeForBook(tribute, tStyle);
  const tributeIndex = ordered.findIndex((x) => x.tributeId === tribute.tributeId);
  const displayFrom = tStyle.fromName?.trim() || tribute.name?.trim() || "Tribute";
  const baseTitle =
    ordered.length === 1 ? displayFrom : `Tribute ${tributeIndex + 1}`;
  parts.forEach((partSlice) => {
    const fitted = fitTributeBookStyleForLeaf(
      tribute,
      tStyle,
      partSlice.content,
      partSlice.part > 1
    );
    result.push({
      id: `tribute-${tribute.tributeId}-p${partSlice.part}`,
      title:
        partSlice.part > 1 ? `${baseTitle} (cont.)` : baseTitle,
      tributes: [tribute],
      part: partSlice.part,
      totalParts: partSlice.totalParts,
      content: partSlice.content,
      shared: false,
      fillFontSize: fitted.fontSize,
      imageOnly: Boolean(imageOnlyTributeImages(partSlice.content)),
      fitMedia: Boolean(imageAndRecordingTribute(partSlice.content)),
    });
  });
}

/**
 * Flatten book tributes into the same A5 leaves as online Kalvettu book view.
 * Shared pages stay together only when they fit; overflow continues onto later leaves,
 * one tribute per page.
 */
export function listTributeBookLeaves(
  ordered: Tribute[],
  cfg?: TributesBookConfig | null
): TributeBookLeaf[] {
  const grouped = groupTributesIntoLeaves(ordered, cfg?.sharedPages);
  const result: TributeBookLeaf[] = [];

  grouped.forEach((leafTributes) => {
    if (leafTributes.length > 1) {
      const fits = sharedTributesFit(leafTributes, (tribute) =>
        resolveTributeBookStyle(cfg, tribute.tributeId)
      );
      const weightFits = leafTributes.every((tribute) => {
        const style = resolveTributeBookStyle(cfg, tribute.tributeId);
        return (
          tributeWeight(tribute.message ?? "") <=
          onePageWeightForStyle(style) / leafTributes.length
        );
      });
      if (fits ?? weightFits) {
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
          fillFontSize: fitSharedTributeFillFont(leafTributes, (tribute) =>
            resolveTributeBookStyle(cfg, tribute.tributeId)
          ),
        });
        return;
      }
      leafTributes.forEach((tribute) => {
        pushSingleTributeLeaves(result, ordered, tribute, cfg);
      });
      return;
    }

    pushSingleTributeLeaves(result, ordered, leafTributes[0], cfg);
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
