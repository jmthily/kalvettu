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
  "h4",
  "span",
  "div",
  "font",
  "figure",
];

/** True for white / near-white text that disappears on Kalvettu cream pages. */
export function isNearWhiteTextColor(raw: string): boolean {
  const c = raw.trim().toLowerCase();
  if (!c) return false;
  if (
    c === "white" ||
    c === "transparent" ||
    c === "#fff" ||
    c === "#ffffff" ||
    c === "#fefefe" ||
    c === "#fafafa" ||
    c === "#f5f5f5" ||
    c === "#f8f8f8" ||
    c === "#fcfcfc" ||
    c === "rgb(255,255,255)" ||
    c === "rgba(255,255,255,1)"
  ) {
    return true;
  }
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) {
      h = h
        .split("")
        .map((ch) => ch + ch)
        .join("");
    }
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return r >= 235 && g >= 235 && b >= 235;
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(c);
  if (rgb) {
    const r = Number(rgb[1]);
    const g = Number(rgb[2]);
    const b = Number(rgb[3]);
    return r >= 235 && g >= 235 && b >= 235;
  }
  return false;
}

/**
 * Strip pasted Word/Docs white (or near-white) text colours so messages stay
 * readable on cream / light Kalvettu backgrounds.
 */
export function stripInvisibleTextColors(html: string): string {
  if (!html || typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(
    `<div id="root">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("root");
  if (!root) return html;

  root.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const style = el.getAttribute("style");
    if (style) {
      const next = style
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .filter((part) => {
          const m = /^color\s*:\s*(.+)$/i.exec(part);
          if (!m) return true;
          return !isNearWhiteTextColor(m[1]);
        })
        .join("; ");
      if (next) el.setAttribute("style", next);
      else el.removeAttribute("style");
    }
    if (el.tagName === "FONT") {
      const color = el.getAttribute("color");
      if (color && isNearWhiteTextColor(color)) {
        el.removeAttribute("color");
      }
    }
  });

  return root.innerHTML;
}

const ALLOWED_STYLE_PROPS = new Set([
  "color",
  "font-size",
  "font-family",
  "font-weight",
  "font-style",
  "text-align",
  "text-decoration",
  "width",
  "max-width",
  "height",
]);

function isSafeCssValue(prop: string, value: string): boolean {
  const v = value.trim();
  if (!v || v.length > 240) return false;
  if (/url\s*\(|expression|javascript|@import|behavior/i.test(v)) return false;
  if (prop === "font-family") {
    return /^[a-zA-Z0-9\s,"'\-_.,()]+$/.test(v);
  }
  if (prop === "font-size") {
    return /^(\d+(\.\d+)?)(px|em|rem|%)$/.test(v);
  }
  if (prop === "width" || prop === "max-width" || prop === "height") {
    return /^(auto|(\d+(\.\d+)?)(px|em|rem|%))$/.test(v);
  }
  if (prop === "color") {
    return /^(#([0-9a-f]{3}|[0-9a-f]{6})|rgba?\([^)]+\)|[a-z]+)$/i.test(v);
  }
  return /^[a-z0-9\s-]+$/i.test(v);
}

/** Keep only safe inline styles used by the shared rich-text editor. */
export function sanitizeInlineStyles(html: string): string {
  if (!html || typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(
    `<div id="root">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("root");
  if (!root) return html;

  root.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const style = el.getAttribute("style");
    if (!style) return;
    const next = style
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .filter((part) => {
        const idx = part.indexOf(":");
        if (idx < 0) return false;
        const prop = part.slice(0, idx).trim().toLowerCase();
        const value = part.slice(idx + 1).trim();
        return ALLOWED_STYLE_PROPS.has(prop) && isSafeCssValue(prop, value);
      })
      .join("; ");
    if (next) el.setAttribute("style", next);
    else el.removeAttribute("style");
  });

  return root.innerHTML;
}

export function sanitizeTributeHtml(html: string): string {
  if (typeof window === "undefined") return html;
  const cleaned = sanitizeInlineStyles(stripInvisibleTextColors(html));
  return DOMPurify.sanitize(cleaned, {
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
      "color",
      "size",
      "face",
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

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Convert stored biography text or HTML into editor-ready HTML. */
export function toEditorHtml(content: string): string {
  const raw = content ?? "";
  if (!raw.trim()) return "";
  if (isHtmlContent(raw)) return raw;
  return raw
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtmlText(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function biographyPlainText(content?: string | null): string {
  const raw = content?.trim() ?? "";
  if (!raw) return "";
  return isHtmlContent(raw) ? stripHtml(raw) : raw.replace(/\s+/g, " ").trim();
}

/** One biography: older life-history text is appended when it is still stored separately. */
export function combinedBiographyHtml(
  biography?: string | null,
  lifeHistory?: string | null
): string {
  const bio = biography?.trim() ?? "";
  const life = lifeHistory?.trim() ?? "";
  if (!life) return biography ?? "";
  if (!bio) return lifeHistory ?? "";
  if (biographyPlainText(bio) === biographyPlainText(life)) return bio;
  return `${bio}<p></p>${life}`;
}

/** Max images allowed in one biography. */
export const MAX_BIOGRAPHY_IMAGES = 12;

/** Max images allowed in one tribute / shared memory. */
export const MAX_TRIBUTE_IMAGES = 3;
/** Max voice/video clips in one tribute. */
export const MAX_TRIBUTE_AV = 2;

export function countTributeImages(html: string): number {
  const matches = html.match(/<img\b[^>]*>/gi);
  return matches?.length ?? 0;
}

/**
 * True when the tribute body should render (written words and/or images).
 * Images alone used to look “empty” because stripHtml ignores <img>.
 */
export function hasRenderableTributeBody(html: string): boolean {
  if (!html?.trim()) return false;
  if (countTributeImages(html) > 0) return true;
  return stripHtml(html).length > 0;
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

function attrSrc(attrs: string): string {
  const m = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
  const raw = (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
  // If HTML had &amp; entities, turn them back into & for media element src.
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<");
}

/**
 * Regex-based extraction — avoids DOMParser mangling signed S3 URLs that
 * contain raw `&` query separators.
 */
export function listTributeMedia(html: string): TributeMediaItem[] {
  if (!html.trim()) return [];
  const items: TributeMediaItem[] = [];
  let n = 0;
  const push = (kind: TributeMediaKind, src: string) => {
    if (!src) return;
    n += 1;
    const count = items.filter((i) => i.kind === kind).length + 1;
    items.push({
      id: `${kind}-${n}-${src.slice(-32)}`,
      kind,
      src,
      label:
        kind === "image"
          ? `Image ${count}`
          : kind === "audio"
            ? `Voice recording ${count}`
            : `Video ${count}`,
    });
  };

  html.replace(
    /<(audio|video)\b([^>]*)>(?:[\s\S]*?<\/\1>)?/gi,
    (_full, tag: string, attrs: string) => {
      push(tag.toLowerCase() === "audio" ? "audio" : "video", attrSrc(attrs));
      return "";
    }
  );
  html.replace(/<img\b([^>]*)\/?>/gi, (_full, attrs: string) => {
    push("image", attrSrc(attrs));
    return "";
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
 * Uses regex (not DOMParser) so signed URLs with `&` stay intact.
 */
export function splitTributeAv(html: string): { textHtml: string; avHtml: string[] } {
  if (!html.trim()) return { textHtml: "", avHtml: [] };
  const avHtml: string[] = [];
  let textHtml = html.replace(
    /<p>\s*<(audio|video)\b([^>]*)>([\s\S]*?)<\/\1>\s*<\/p>/gi,
    (full) => {
      avHtml.push(full);
      return "";
    }
  );
  textHtml = textHtml.replace(
    /<(audio|video)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (full) => {
      avHtml.push(`<p>${full}</p>`);
      return "";
    }
  );
  textHtml = textHtml.replace(/<(audio|video)\b([^>]*)\/>/gi, (full) => {
    avHtml.push(`<p>${full}</p>`);
    return "";
  });
  return { textHtml, avHtml };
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
