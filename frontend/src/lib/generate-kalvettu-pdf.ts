import { toJpeg } from "html-to-image";
import { PDFDocument } from "pdf-lib";

const A5_WIDTH_PT = (148 * 72) / 25.4;
const A5_HEIGHT_PT = (210 * 72) / 25.4;
const MAX_PAGES = 100;

export async function generateKalvettuPdfFromBook(
  slug: string,
  onProgress: (label: string, percent: number) => void
): Promise<File> {
  onProgress("Loading the Kalvettu book…", 5);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;left:-14000px;top:0;width:900px;height:1400px;border:0;";
  iframe.src = `/memorial/${encodeURIComponent(slug)}?view=book&export=1`;
  document.body.appendChild(iframe);

  try {
    const doc = await waitForBookDocument(iframe);
    const pages = await waitForPrintPages(doc, onProgress);
    if (pages.length > MAX_PAGES) {
      throw new Error(
        `This Kalvettu has ${pages.length} pages. The maximum is ${MAX_PAGES}.`
      );
    }

    await prepareImages(doc);
    await doc.fonts?.ready;
    const pdf = await PDFDocument.create();
    for (let i = 0; i < pages.length; i += 1) {
      onProgress(
        `Creating PDF page ${i + 1} of ${pages.length}…`,
        20 + Math.round(((i + 1) / pages.length) * 70)
      );
      const jpeg = await toJpeg(pages[i], {
        quality: 0.92,
        pixelRatio: 2,
        cacheBust: false,
        backgroundColor: "#fffdf8",
      });
      const image = await pdf.embedJpg(jpeg);
      const page = pdf.addPage([A5_WIDTH_PT, A5_HEIGHT_PT]);
      page.drawImage(image, {
        x: 0,
        y: 0,
        width: A5_WIDTH_PT,
        height: A5_HEIGHT_PT,
      });
    }

    const bytes = await pdf.save();
    onProgress("PDF ready", 95);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new File([copy], `kalvettu-${slug}.pdf`, {
      type: "application/pdf",
    });
  } finally {
    iframe.remove();
  }
}

async function waitForBookDocument(
  iframe: HTMLIFrameElement
): Promise<Document> {
  if (iframe.contentDocument?.readyState !== "complete") {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("The Kalvettu book took too long to load.")),
        30000
      );
      iframe.addEventListener(
        "load",
        () => {
          window.clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
    });
  }
  const doc = iframe.contentDocument;
  if (!doc) {
    throw new Error("The Kalvettu book could not be opened for PDF export.");
  }
  return doc;
}

async function waitForPrintPages(
  doc: Document,
  onProgress: (label: string, percent: number) => void
): Promise<HTMLElement[]> {
  const started = Date.now();
  let lastCount = -1;
  let stableSince = Date.now();

  while (Date.now() - started < 45000) {
    const pages = [
      ...doc.querySelectorAll<HTMLElement>(".book-print-page"),
    ];
    onProgress(
      pages.length
        ? `Preparing ${pages.length} Kalvettu pages…`
        : "Preparing Kalvettu pages…",
      12
    );
    const ready =
      pages.length > 0 &&
      pages.every((page) => page.getBoundingClientRect().height > 100);
    if (ready && pages.length === lastCount) {
      if (Date.now() - stableSince >= 1500) return pages;
    } else {
      lastCount = pages.length;
      stableSince = Date.now();
    }
    await sleep(250);
  }
  throw new Error("The Kalvettu pages did not finish rendering.");
}

async function prepareImages(doc: Document) {
  const images = [...doc.querySelectorAll("img")];
  await Promise.all(
    images.map(async (img) => {
      const src = img.getAttribute("src") || img.currentSrc || "";
      const proxied = proxiedImageUrl(src);
      if (proxied && proxied !== src) {
        img.removeAttribute("crossorigin");
        await new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
          img.setAttribute("src", proxied);
        });
        return;
      }
      if (!img.complete) await waitForImage(img);
    })
  );

  const styled = [...doc.querySelectorAll<HTMLElement>("*")];
  for (const el of styled) {
    const bg = el.style.backgroundImage || "";
    const match = bg.match(/url\(["']?(https?:\/\/[^"')]+)["']?\)/i);
    if (!match) continue;
    const proxied = proxiedImageUrl(match[1]);
    if (proxied) {
      el.style.backgroundImage = `url("${proxied}")`;
    }
  }
}

function proxiedImageUrl(src: string): string | null {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return null;
  if (src.startsWith("/api/event-photo")) return src;
  if (src.startsWith("/") && !src.startsWith("//")) return src;
  try {
    const url = new URL(src, window.location.origin);
    if (url.origin === window.location.origin) return src;
    if (url.protocol !== "https:") return src;
    return `/api/event-photo?url=${encodeURIComponent(url.toString())}`;
  } catch {
    return src;
  }
}

function waitForImage(img: HTMLImageElement): Promise<void> {
  return new Promise((resolve) => {
    if (img.complete && img.naturalWidth > 0) {
      resolve();
      return;
    }
    img.addEventListener("load", () => resolve(), { once: true });
    img.addEventListener("error", () => resolve(), { once: true });
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
