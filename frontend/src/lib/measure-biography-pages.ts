"use client";

import {
  biographyLeafLayout,
  splitBiographyBlocks,
  wrapBiographyBlock,
  type BiographyTextBox,
} from "@/lib/book-biography";
import {
  isHtmlContent,
  sanitizeTributeHtml,
  stripHtml,
} from "@/lib/tribute-html";
import type {
  KalvettuPageFrameId,
  SectionPageStyle,
} from "@/lib/kalvettu-book-config";

const PROBE_WIDTH = 360;
const PROBE_HEIGHT = (PROBE_WIDTH * 210) / 148;
const FIT_SLACK_PX = 14;

export function displayedBiographyLeafSize(): {
  width: number;
  height: number;
} {
  if (typeof document === "undefined") {
    return { width: PROBE_WIDTH, height: PROBE_HEIGHT };
  }
  const preview = document.querySelector<HTMLElement>(
    '[aria-label="Book page preview"] .book-scroll__sheet'
  );
  const book = document.querySelector<HTMLElement>(
    ".book-scroll__page .book-scroll__sheet"
  );
  const sheet = preview ?? book;
  if (sheet && sheet.clientWidth >= 40 && sheet.clientHeight >= 40) {
    return { width: sheet.clientWidth, height: sheet.clientHeight };
  }
  return { width: PROBE_WIDTH, height: PROBE_HEIGHT };
}

export type BiographyMeasureOptions = {
  content: string;
  style?: SectionPageStyle | null;
  heading: string;
  showHeading?: boolean;
  pageFrame?: KalvettuPageFrameId;
};

function pageHeading(base: string, index: number): string {
  const title = base.trim();
  if (!title) return "";
  return index <= 0 ? title : `${title} (${index + 1})`;
}

function joinBlocks(blocks: string[], html: boolean): string {
  return html ? blocks.join("") : blocks.join("\n\n");
}

function applyBox(
  el: HTMLElement,
  box: BiographyTextBox,
  scale: number,
  extra?: { bottom?: string }
) {
  el.style.position = "absolute";
  el.style.left = `${box.x}%`;
  el.style.top = `${box.y}%`;
  el.style.width = `${box.w}%`;
  el.style.margin = "0";
  el.style.fontFamily = box.fontFamily;
  el.style.fontSize = `${Math.max(4, box.fontSize * scale)}px`;
  el.style.lineHeight = "1.35";
  el.style.color = box.color;
  el.style.fontWeight = box.bold ? "700" : "400";
  el.style.fontStyle = box.italic ? "italic" : "normal";
  el.style.textAlign = box.align;
  if (extra?.bottom) el.style.bottom = extra.bottom;
}

function fillBody(host: HTMLElement, content: string) {
  const value = content.trim();
  if (!value) {
    host.replaceChildren();
    return;
  }
  if (!isHtmlContent(value)) {
    const p = document.createElement("p");
    p.className = "whitespace-pre-wrap break-words leading-[inherit] text-inherit";
    p.textContent = value;
    host.replaceChildren(p);
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "leading-[inherit] text-inherit";
  const space = document.createElement("div");
  space.className = "space-y-4";
  const htmlHost = document.createElement("div");
  const inner = document.createElement("div");
  inner.className = "tribute-content leading-relaxed text-stone-700";
  inner.innerHTML = sanitizeTributeHtml(value);
  htmlHost.appendChild(inner);
  space.appendChild(htmlHost);
  wrap.appendChild(space);
  host.replaceChildren(wrap);
}

function leafFits(host: HTMLElement): boolean {
  const body =
    host.querySelector<HTMLElement>(".kalvettu-biography-leaf__body") ??
    host.querySelector<HTMLElement>(".kalvettu-biography-leaf") ??
    host.querySelector<HTMLElement>(".book-scroll__body");
  if (!body) return true;
  if (body.scrollHeight > body.clientHeight + 1) return false;
  const limit = body.getBoundingClientRect().bottom - FIT_SLACK_PX;
  const nodes = [
    ...body.querySelectorAll<HTMLElement>("p, li, blockquote, img, h1, h2, h3"),
  ];
  const last = nodes[nodes.length - 1];
  if (!last) return true;
  return last.getBoundingClientRect().bottom <= limit;
}

function longestFittingPrefix(
  block: string,
  fits: (html: string) => boolean,
  html: boolean,
  prefixBlocks: string[]
): string | null {
  const plain = isHtmlContent(block) ? stripHtml(block) : block.trim();
  if (!plain) return null;
  let lo = 1;
  let hi = plain.length;
  let best = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidatePlain = plain.slice(0, mid).trim();
    const candidate = isHtmlContent(block)
      ? wrapBiographyBlock(block, candidatePlain)
      : candidatePlain;
    const trial = joinBlocks([...prefixBlocks, candidate], html);
    if (candidatePlain && fits(trial)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best <= 0) return null;
  let cut = best;
  const window = plain.slice(0, best + 1);
  const space = Math.max(window.lastIndexOf(" "), window.lastIndexOf("\n"));
  if (space >= Math.max(12, best * 0.45)) cut = space;
  const headPlain = plain.slice(0, cut).trim();
  if (!headPlain) return null;
  return isHtmlContent(block) ? wrapBiographyBlock(block, headPlain) : headPlain;
}

function remainderAfter(block: string, head: string): string {
  const plain = isHtmlContent(block) ? stripHtml(block) : block.trim();
  const headPlain = isHtmlContent(head) ? stripHtml(head) : head.trim();
  const rest = plain.slice(headPlain.length).trim();
  if (!rest) return "";
  return isHtmlContent(block) ? wrapBiographyBlock(block, rest) : rest;
}

/**
 * Pack biography blocks by rendering each trial leaf at A5 size, so font size,
 * X/Y, and width changes fill the page instead of leaving a fixed character cap.
 */
export function measureBiographyBookChunks(
  opts: BiographyMeasureOptions
): string[] | null {
  if (typeof document === "undefined") return null;
  const raw = opts.content?.trim() ?? "";
  if (!raw) return [""];
  const blocks = splitBiographyBlocks(raw);
  if (blocks.length === 0) return [""];

  const html = isHtmlContent(raw);
  const layout = biographyLeafLayout(opts.style);
  const showHeading = opts.showHeading !== false;
  const frame = opts.pageFrame ?? opts.style?.pageFrame ?? "classic";
  const hideHeader = layout.fromCanvas;
  const leafSize = displayedBiographyLeafSize();
  const scale = leafSize.width / PROBE_WIDTH;

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = [
    "position:fixed",
    "left:-12000px",
    "top:0",
    `width:${leafSize.width}px`,
    `height:${leafSize.height}px`,
    "pointer-events:none",
    "opacity:0",
  ].join(";");
  document.body.appendChild(host);

  const sheet = document.createElement("div");
  sheet.className = `book-scroll__sheet kalvettu-sheet relative overflow-hidden kalvettu-page-frame kalvettu-page-frame--${frame}`;
  sheet.style.width = `${leafSize.width}px`;
  sheet.style.height = `${leafSize.height}px`;
  const body = document.createElement("div");
  body.className = "book-scroll__body relative z-10 h-full";
  sheet.appendChild(body);
  host.appendChild(sheet);

  const renderLeaf = (content: string, heading: string) => {
    body.replaceChildren();
    if (!hideHeader && heading) {
      const title = document.createElement("h2");
      title.className =
        "mb-4 text-center font-serif text-xl text-maroon-800 sm:mb-5 sm:text-2xl";
      title.textContent = heading;
      body.appendChild(title);
    }
    if (layout.fromCanvas) {
      const leaf = document.createElement("div");
      leaf.className =
        "kalvettu-biography-leaf kalvettu-biography-leaf--canvas relative h-full w-full overflow-hidden";
      if (showHeading && layout.heading && heading.trim()) {
        const h2 = document.createElement("h2");
        applyBox(h2, layout.heading, scale);
        h2.textContent = heading.trim();
        leaf.appendChild(h2);
      }
      const text = document.createElement("div");
      text.className = "kalvettu-biography-leaf__body overflow-hidden";
      applyBox(text, layout.body, scale, { bottom: "7%" });
      fillBody(text, content);
      leaf.appendChild(text);
      body.appendChild(leaf);
      return;
    }
    const leaf = document.createElement("div");
    leaf.className = "kalvettu-biography-leaf min-h-0 overflow-hidden";
    fillBody(leaf, content);
    body.appendChild(leaf);
  };

  try {
    const pages: string[] = [];
    let current: string[] = [];
    const queue = [...blocks];

    const fitsCurrent = (nextBlocks: string[], pageIndex: number) => {
      renderLeaf(joinBlocks(nextBlocks, html), pageHeading(opts.heading, pageIndex));
      return leafFits(host);
    };

    while (queue.length > 0) {
      const block = queue.shift() as string;
      const pageIndex = pages.length;
      if (fitsCurrent([...current, block], pageIndex)) {
        current.push(block);
        continue;
      }

      const prefix = current;
      const head = longestFittingPrefix(
        block,
        (trialHtml) => {
          renderLeaf(trialHtml, pageHeading(opts.heading, pageIndex));
          return leafFits(host);
        },
        html,
        prefix
      );

      if (head) {
        const rest = remainderAfter(block, head);
        pages.push(joinBlocks([...prefix, head], html));
        current = [];
        if (rest) queue.unshift(rest);
        continue;
      }

      if (prefix.length > 0) {
        pages.push(joinBlocks(prefix, html));
        current = [];
        queue.unshift(block);
        continue;
      }

      pages.push(joinBlocks([block], html));
      current = [];
    }

    if (current.length > 0) pages.push(joinBlocks(current, html));
    return pages.length > 0 ? pages : [""];
  } finally {
    host.remove();
  }
}
