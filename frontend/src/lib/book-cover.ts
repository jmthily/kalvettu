import type { MediaItem, Memorial } from "@/lib/types";

const COVER_CAPTIONS = new Set([
  "Book cover",
  "Book cover (top)",
  "Book cover (bottom)",
]);

/** True when a media item is a Page 1 book cover image rather than a gallery photo. */
export function isBookCoverPhoto(
  item: Pick<MediaItem, "mediaId" | "caption">,
  memorial?: Pick<Memorial, "bookCoverMediaId" | "bookCoverBottomMediaId"> | null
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
  return Boolean(item.caption && COVER_CAPTIONS.has(item.caption));
}
