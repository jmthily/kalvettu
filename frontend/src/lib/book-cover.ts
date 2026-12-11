import type { MediaItem, Memorial } from "@/lib/types";

const COVER_CAPTIONS = new Set([
  "Book cover",
  "Book cover (top)",
  "Book cover (bottom)",
]);

/** Prefix applied to images uploaded inside the Kalvettu book designer so they stay out of the Media gallery. */
export const KALVETTU_ASSET_CAPTION_PREFIX = "[kalvettu-book] ";

const COVER_CAPTION_REGEX =
  /^(?:\[kalvettu-book\]|.*(?:front\s*[-_]?\s*cover|back\s*[-_]?\s*cover|book\s*[-_]?\s*cover|kalvettu\s*[-_]?\s*cover))/i;

function collectMediaRefs(value: unknown, out: Set<string>) {
  if (!value) return;
  if (typeof value === "string") {
    if (value.startsWith("media:")) {
      out.add(value.slice("media:".length));
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectMediaRefs(item, out);
    return;
  }
  if (typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectMediaRefs(v, out);
    }
  }
}

/**
 * True when a media item is a Kalvettu book design asset (front cover, back cover,
 * or book chapter illustration) rather than a shared memory / tribute / gallery Media upload.
 */
export function isBookCoverPhoto(
  item: Pick<MediaItem, "mediaId" | "caption">,
  memorial?: Pick<Memorial, "bookCoverMediaId" | "bookCoverBottomMediaId" | "bookConfig"> | null
): boolean {
  if (
    memorial?.bookCoverMediaId &&
    item.mediaId === memorial.bookCoverMediaId
  ) {
    return true;
  }
  if (
    memorial?.bookCoverBottomMediaId &&
    item.mediaId === memorial.bookCoverBottomMediaId
  ) {
    return true;
  }
  if (
    item.caption &&
    (COVER_CAPTIONS.has(item.caption) ||
      COVER_CAPTION_REGEX.test(item.caption.trim()))
  ) {
    return true;
  }
  if (memorial?.bookConfig) {
    const bookIds = new Set<string>();
    collectMediaRefs(memorial.bookConfig, bookIds);
    if (bookIds.has(item.mediaId)) return true;
  }
  return false;
}
