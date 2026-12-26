import {
  KAVASAM_DEFAULT_IMAGE_SIZE,
  KAVASAM_LEAF_LAYOUT,
  defaultKavasamFlowStyle,
  kavasamHtmlToText,
  kavasamPaintedRect,
  kavasamTextBox,
  plainTextToKavasamHtml,
  splitKavasamFallback,
  type KavasamFlowStyle,
} from "@/lib/book-kavasam";
import { displayedBiographyLeafSize } from "@/lib/measure-biography-pages";
import { sanitizeTributeHtml } from "@/lib/tribute-html";

function usableLeafSize(
  el: HTMLElement | null
): { width: number; height: number } | null {
  if (el && el.clientWidth >= 40 && el.clientHeight >= 40) {
    return { width: el.clientWidth, height: el.clientHeight };
  }
  return null;
}

let kavasamMeasureHost: HTMLDivElement | null = null;

/**
 * Biography canvas leaves drop the sheet padding, so their body is wider than
 * a kavasam leaf. Measuring that body changes the hymn page count as soon as
 * the reader turns onto a tribute.
 */
function measureStandardKavasamLeafSize(): {
  width: number;
  height: number;
} | null {
  const sheet = document.querySelector<HTMLElement>(
    ".book-scroll__page .book-scroll__sheet"
  );
  if (!sheet || sheet.clientWidth < 40 || sheet.clientHeight < 40) {
    return null;
  }
  if (!kavasamMeasureHost) {
    kavasamMeasureHost = document.createElement("div");
    kavasamMeasureHost.setAttribute("aria-hidden", "true");
    kavasamMeasureHost.setAttribute("data-kavasam-measure-host", "true");
    kavasamMeasureHost.style.cssText = [
      "position:fixed",
      "left:-12000px",
      "top:0",
      "pointer-events:none",
      "opacity:0",
    ].join(";");
    const page = document.createElement("article");
    page.className = "book-scroll__page";
    const probe = document.createElement("div");
    probe.className =
      "book-scroll__sheet kalvettu-sheet relative overflow-hidden kalvettu-page-frame kalvettu-page-frame--classic";
    const body = document.createElement("div");
    body.className = "book-scroll__body relative z-10";
    const leaf = document.createElement("div");
    leaf.className =
      "kalvettu-kavasam-leaf relative h-full w-full overflow-hidden";
    const folio = document.createElement("p");
    folio.className = "book-scroll__folio relative z-10";
    folio.textContent = "00";
    body.appendChild(leaf);
    probe.appendChild(body);
    probe.appendChild(folio);
    page.appendChild(probe);
    kavasamMeasureHost.appendChild(page);
    document.body.appendChild(kavasamMeasureHost);
  }
  const probe = kavasamMeasureHost.querySelector<HTMLElement>(
    ".book-scroll__sheet"
  );
  const leaf = kavasamMeasureHost.querySelector<HTMLElement>(
    ".kalvettu-kavasam-leaf"
  );
  if (!probe || !leaf) return null;
  probe.style.width = `${sheet.clientWidth}px`;
  probe.style.height = `${sheet.clientHeight}px`;
  return usableLeafSize(leaf);
}

export function displayedKavasamLeafSize(): { width: number; height: number } {
  if (typeof document === "undefined") {
    return displayedBiographyLeafSize();
  }
  // Prefer the designer preview, then the painted kavasam leaf, then a
  // standard book body. Do not measure whichever leaf is currently open.
  return (
    usableLeafSize(
      document.querySelector<HTMLElement>(
        '[aria-label="Book page preview"] .kalvettu-kavasam-leaf'
      )
    ) ??
    usableLeafSize(
      document.querySelector<HTMLElement>(
        '[aria-label="Book page preview"] .book-scroll__body'
      )
    ) ??
    usableLeafSize(
      document.querySelector<HTMLElement>(
        ".book-scroll__page .kalvettu-kavasam-leaf"
      )
    ) ??
    measureStandardKavasamLeafSize() ??
    displayedBiographyLeafSize()
  );
}

function leafFits(body: HTMLElement): boolean {
  if (body.scrollHeight > body.clientHeight + 1) return false;
  const last = body.lastElementChild as HTMLElement | null;
  if (!last) return body.scrollHeight <= body.clientHeight + 1;
  return (
    last.getBoundingClientRect().bottom <=
    body.getBoundingClientRect().bottom + 1
  );
}

export function loadKavasamImageSize(
  imageUrl?: string | null
): Promise<{ width: number; height: number }> {
  if (!imageUrl || typeof Image === "undefined") {
    return Promise.resolve({ ...KAVASAM_DEFAULT_IMAGE_SIZE });
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
        return;
      }
      resolve({ ...KAVASAM_DEFAULT_IMAGE_SIZE });
    };
    img.onerror = () => resolve({ ...KAVASAM_DEFAULT_IMAGE_SIZE });
    img.src = imageUrl;
  });
}

function kavasamBlocks(html: string): string[] {
  const clean = sanitizeTributeHtml(html).trim();
  if (!clean) return [""];
  const doc = new DOMParser().parseFromString(clean, "text/html");
  const blocks = [...doc.body.childNodes]
    .map((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        return (node as HTMLElement).outerHTML;
      }
      const text = node.textContent?.trim() ?? "";
      return text ? `<p>${text}</p>` : "";
    })
    .filter(Boolean);
  return blocks.length > 0 ? blocks : [clean];
}

function splitOverflowBlock(block: string): string[] {
  const doc = new DOMParser().parseFromString(block, "text/html");
  const root = doc.body.firstElementChild;
  const html = root?.innerHTML ?? block;
  const lines = html
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length <= 1) return [block];
  const tag = root?.tagName.toLowerCase() || "p";
  const attrs = root
    ? [...root.attributes]
        .map(
          (attr) =>
            ` ${attr.name}="${attr.value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`
        )
        .join("")
    : "";
  return lines.map((line) => `<${tag}${attrs}>${line}</${tag}>`);
}

/**
 * Pack kavasam HTML onto A5 parchment leaves by measuring the same text box
 * the book and designer preview use.
 */
export function measureKavasamBookChunks(
  html: string,
  imageSize: { width: number; height: number } = KAVASAM_DEFAULT_IMAGE_SIZE,
  style: KavasamFlowStyle = defaultKavasamFlowStyle(html)
): string[] | null {
  if (typeof document === "undefined") return null;
  const rawHtml = html.trim() || plainTextToKavasamHtml(kavasamHtmlToText(html));
  if (!rawHtml) return [""];

  const leafSize = displayedKavasamLeafSize();
  const painted = kavasamPaintedRect(
    leafSize.width,
    leafSize.height,
    imageSize.width,
    imageSize.height
  );
  const textBox = kavasamTextBox(painted, style);
  const scale = leafSize.width / 360;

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

  const body = document.createElement("div");
  body.className = "kalvettu-kavasam-text";
  body.style.cssText = [
    "position:absolute",
    `top:${textBox.top}px`,
    `left:${textBox.left}px`,
    `width:${textBox.width}px`,
    `height:${textBox.height}px`,
    "overflow:hidden",
    `font-size:${Math.max(8, style.fontSize * scale)}px`,
    `line-height:${KAVASAM_LEAF_LAYOUT.lineHeight}`,
    "font-family:serif",
    `font-weight:${style.bold ? 700 : 400}`,
    `font-style:${style.italic ? "italic" : "normal"}`,
    `text-align:${style.align}`,
    `color:${style.color}`,
  ].join(";");
  host.appendChild(body);

  const fits = (chunk: string) => {
    body.innerHTML = chunk;
    return leafFits(body);
  };

  try {
    const pages: string[] = [];
    let current: string[] = [];
    const flush = () => {
      const chunk = current.join("");
      if (chunk.trim()) pages.push(chunk);
      current = [];
    };

    const queue = kavasamBlocks(rawHtml);
    const placeLines = (lines: string[]) => {
      for (const line of lines) {
        const lineTrial = [...current, line];
        if (fits(lineTrial.join(""))) {
          current = lineTrial;
          continue;
        }
        if (current.length > 0) flush();
        if (fits(line)) current = [line];
        else pages.push(line);
      }
    };
    for (const block of queue) {
      const trial = [...current, block];
      if (fits(trial.join(""))) {
        current = trial;
        continue;
      }
      const lines = splitOverflowBlock(block);
      if (lines.length > 1) {
        placeLines(lines);
        continue;
      }
      if (current.length > 0) flush();
      if (fits(block)) current = [block];
      else pages.push(block);
    }
    flush();
    return pages.length > 0 ? pages : [""];
  } catch {
    return splitKavasamFallback(kavasamHtmlToText(rawHtml)).map((chunk) =>
      plainTextToKavasamHtml(chunk)
    );
  } finally {
    host.remove();
  }
}
