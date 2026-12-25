import {
  KAVASAM_DEFAULT_IMAGE_SIZE,
  KAVASAM_LEAF_LAYOUT,
  kavasamPaintedRect,
  kavasamTextBox,
  splitKavasamFallback,
} from "@/lib/book-kavasam";
import { displayedBiographyLeafSize } from "@/lib/measure-biography-pages";

function leafFits(body: HTMLElement): boolean {
  if (body.scrollHeight > body.clientHeight + 1) return false;
  const last = body.lastElementChild as HTMLElement | null;
  if (!last) return true;
  return last.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1;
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

/**
 * Pack kavasam lines onto A5 parchment leaves by measuring the same text box
 * the book and designer preview use.
 */
export function measureKavasamBookChunks(
  text: string,
  imageSize: { width: number; height: number } = KAVASAM_DEFAULT_IMAGE_SIZE
): string[] | null {
  if (typeof document === "undefined") return null;
  const raw = text.replace(/\r\n/g, "\n").trim();
  if (!raw) return [""];

  const lines = raw.split("\n");
  const leafSize = displayedBiographyLeafSize();
  const painted = kavasamPaintedRect(
    leafSize.width,
    leafSize.height,
    imageSize.width,
    imageSize.height
  );
  const textBox = kavasamTextBox(painted);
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
  body.style.cssText = [
    "position:absolute",
    `top:${textBox.top}px`,
    `left:${textBox.left}px`,
    `width:${textBox.width}px`,
    `height:${textBox.height}px`,
    "overflow:hidden",
    `font-size:${Math.max(8, KAVASAM_LEAF_LAYOUT.fontSize * scale)}px`,
    "line-height:1.35",
    "white-space:pre-wrap",
    "word-break:break-word",
    "font-family:serif",
  ].join(";");
  host.appendChild(body);

  const fits = (chunk: string) => {
    body.textContent = chunk;
    return leafFits(body);
  };

  try {
    const pages: string[] = [];
    let current: string[] = [];
    const flush = () => {
      const chunk = current.join("\n").trim();
      if (chunk) pages.push(chunk);
      current = [];
    };

    for (const line of lines) {
      const trial = [...current, line];
      if (fits(trial.join("\n"))) {
        current = trial;
        continue;
      }
      if (current.length > 0) flush();
      if (fits(line)) {
        current = [line];
        continue;
      }
      // A single long line still has to start a page; keep it intact.
      pages.push(line.trim());
    }
    flush();
    return pages.length > 0 ? pages : [""];
  } catch {
    return splitKavasamFallback(raw);
  } finally {
    host.remove();
  }
}
