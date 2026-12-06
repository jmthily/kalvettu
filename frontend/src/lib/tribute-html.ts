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
    ],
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
