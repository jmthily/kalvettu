import DOMPurify from "dompurify";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "audio",
  "video",
  "source",
  "blockquote",
  "h3",
  "figure",
];

export function sanitizeTributeHtml(html: string): string {
  if (typeof window === "undefined") return html;
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: [
      "href",
      "src",
      "alt",
      "title",
      "target",
      "rel",
      "controls",
      "preload",
      "type",
      "style",
      "playsinline",
    ],
    ADD_ATTR: ["controls", "playsinline"],
  });
}

export function isHtmlContent(content: string): boolean {
  return /<[a-z][\s\S]*>/i.test(content);
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

/** Max images allowed in one tribute / shared memory. */
export const MAX_TRIBUTE_IMAGES = 3;
/** Max voice/video clips in one tribute. */
export const MAX_TRIBUTE_AV = 2;

export function countTributeImages(html: string): number {
  const matches = html.match(/<img\b[^>]*>/gi);
  return matches?.length ?? 0;
}

export function countTributeAv(html: string): number {
  const matches = html.match(/<(audio|video)\b[^>]*>/gi);
  return matches?.length ?? 0;
}

export type TributeMediaKind = "image" | "audio" | "video";

export type TributeMediaItem = {
  id: string;
  kind: TributeMediaKind;
  src: string;
  label: string;
};

/** List embedded images / audio / video in tribute HTML (browser only). */
export function listTributeMedia(html: string): TributeMediaItem[] {
  if (typeof window === "undefined" || !html.trim()) return [];
  const doc = new DOMParser().parseFromString(
    `<div id="root">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("root");
  if (!root) return [];
  const items: TributeMediaItem[] = [];
  let n = 0;
  root.querySelectorAll("img, audio, video").forEach((el) => {
    const tag = el.tagName.toLowerCase();
    const kind: TributeMediaKind =
      tag === "img" ? "image" : tag === "audio" ? "audio" : "video";
    const src = el.getAttribute("src") || "";
    n += 1;
    items.push({
      id: `${kind}-${n}-${src.slice(-24)}`,
      kind,
      src,
      label:
        kind === "image"
          ? `Image ${items.filter((i) => i.kind === "image").length + 1}`
          : kind === "audio"
            ? `Voice recording ${items.filter((i) => i.kind === "audio").length + 1}`
            : `Video ${items.filter((i) => i.kind === "video").length + 1}`,
    });
  });
  return items;
}

/** Remove the Nth img/audio/video element (0-based among those tags). */
export function removeTributeMediaAt(html: string, index: number): string {
  if (typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(
    `<div id="root">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("root");
  if (!root) return html;
  const nodes = root.querySelectorAll("img, audio, video");
  const target = nodes[index];
  if (!target) return html;
  const wrap = target.closest("p, figure");
  if (wrap && wrap.querySelectorAll("img, audio, video").length === 1) {
    // Drop empty wrapper that only held this media.
    const leftover = (wrap.textContent || "").trim();
    if (!leftover) wrap.remove();
    else target.remove();
  } else {
    target.remove();
  }
  return root.innerHTML;
}

/**
 * contentEditable drops <audio>/<video> in most browsers.
 * Keep clips outside the editor and merge on save.
 */
export function splitTributeAv(html: string): { textHtml: string; avHtml: string[] } {
  if (!html.trim()) return { textHtml: "", avHtml: [] };
  if (typeof window === "undefined") {
    // Server: regex fallback
    const avHtml: string[] = [];
    const textHtml = html
      .replace(/<p>\s*<(audio|video)\b[\s\S]*?<\/\1>\s*<\/p>/gi, (m) => {
        avHtml.push(m);
        return "";
      })
      .replace(/<(audio|video)\b[^>]*(?:\/>|>[\s\S]*?<\/\1>)/gi, (m) => {
        avHtml.push(`<p>${m}</p>`);
        return "";
      });
    return { textHtml, avHtml };
  }
  const doc = new DOMParser().parseFromString(
    `<div id="root">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("root");
  if (!root) return { textHtml: html, avHtml: [] };
  const avHtml: string[] = [];
  root.querySelectorAll("audio, video").forEach((el) => {
    const wrap = el.closest("p, figure");
    if (wrap && wrap.querySelectorAll("audio, video, img").length === 1) {
      avHtml.push(wrap.outerHTML);
      wrap.remove();
    } else {
      avHtml.push(`<p>${el.outerHTML}</p>`);
      el.remove();
    }
  });
  return { textHtml: root.innerHTML, avHtml };
}

export function mergeTributeHtml(textHtml: string, avHtml: string[]): string {
  const text = textHtml.trim();
  const media = avHtml.join("");
  if (!text) return media;
  if (!media) return text;
  return `${text}${media}`;
}

/** Replace temporary preview URLs with s3: keys before saving. */
export function persistTributeHtml(
  html: string,
  urlToKey: Map<string, string>
): string {
  let result = html;
  for (const [previewUrl, fileKey] of urlToKey) {
    result = result.split(previewUrl).join(`s3:${fileKey}`);
  }
  return normalizeTributeHtmlForStorage(result);
}

/** Convert signed S3 image URLs back to s3:key storage format. */
export function normalizeTributeHtmlForStorage(html: string): string {
  return html.replace(/src="([^"]+)"/g, (match, src: string) => {
    if (src.startsWith("s3:")) return match;
    try {
      const url = new URL(src);
      const key = url.pathname.replace(/^\//, "");
      if (key.startsWith("profiles/")) return `src="s3:${key}"`;
    } catch {
      // keep original
    }
    return match;
  });
}
