"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import { TranslateToEnglish } from "@/components/TranslateToEnglish";
import {
  biographyPlainText,
  hasRenderableTributeBody,
  isHtmlContent,
  listTributeMedia,
  sanitizeTributeHtml,
  splitTributeAv,
} from "@/lib/tribute-html";

type LightboxState = {
  photos: { src: string; alt?: string }[];
  index: number;
};

/**
 * Renders tribute text/images plus attached voice/video.
 * Optional onDeleteMedia is for admin (or pre-submit contributor) removal.
 */
export function TributeContent({
  content,
  onDeleteMedia,
  deleteLabel = "Delete",
  fillImages = false,
  fitMedia = false,
  showTranslate = true,
  translateCacheScope,
}: {
  content: string;
  /** When set, show a delete control on each voice/video clip (0-based AV index). */
  onDeleteMedia?: (avIndex: number) => void;
  deleteLabel?: string;
  /** Book photo leaves: let the image fill the remaining page. */
  fillImages?: boolean;
  /** Book photo + recording leaves: keep both on the same page. */
  fitMedia?: boolean;
  showTranslate?: boolean;
  translateCacheScope?: string;
}) {
  const plainForTranslate = biographyPlainText(content);
  const translateBlock =
    showTranslate && plainForTranslate ? (
      <TranslateToEnglish
        source={plainForTranslate}
        cacheScope={translateCacheScope}
        className="mt-3"
      />
    ) : null;
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  const { textHtml, mediaItems } = useMemo(() => {
    if (!isHtmlContent(content)) {
      return { textHtml: "", mediaItems: [] as ReturnType<typeof listTributeMedia> };
    }
    const split = splitTributeAv(content);
    const fromSplit = listTributeMedia(split.avHtml.join(""));
    const fromFull = listTributeMedia(content).filter(
      (item) => item.kind === "audio" || item.kind === "video"
    );
    const seen = new Set(fromSplit.map((i) => i.src));
    const mediaItems = [
      ...fromSplit.filter((i) => i.kind === "audio" || i.kind === "video"),
      ...fromFull.filter((i) => !seen.has(i.src)),
    ];
    return { textHtml: split.textHtml, mediaItems };
  }, [content]);

  function photosFromRoot(root: ParentNode | null) {
    if (!root) return [] as { src: string; alt?: string }[];
    return Array.from(root.querySelectorAll("img"))
      .map((img) => ({
        src: img.currentSrc || img.src,
        alt: img.alt?.trim() || "Tribute photo",
      }))
      .filter((p) => Boolean(p.src));
  }

  function decorateImages(root: ParentNode | null) {
    if (!root) return;
    root.querySelectorAll("img").forEach((img) => {
      img.style.cursor = "zoom-in";
      img.setAttribute("role", "button");
      img.tabIndex = 0;
      img.setAttribute("aria-label", "View image larger");
    });
  }

  function openFromImage(img: HTMLImageElement) {
    const root =
      img.closest(".tribute-content") ?? img.parentElement ?? img;
    decorateImages(root);
    const photos = photosFromRoot(root);
    const src = img.currentSrc || img.src;
    const index = photos.findIndex((p) => p.src === src);
    if (index < 0 || photos.length === 0) return;
    setLightbox({ photos, index });
  }

  function handleBodyClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    if (!target || target.tagName !== "IMG") return;
    e.preventDefault();
    e.stopPropagation();
    openFromImage(target as HTMLImageElement);
  }

  function handleBodyKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target as HTMLElement | null;
    if (!target || target.tagName !== "IMG") return;
    e.preventDefault();
    e.stopPropagation();
    openFromImage(target as HTMLImageElement);
  }

  if (!isHtmlContent(content)) {
    return (
      <>
        <p className="whitespace-pre-wrap leading-relaxed text-stone-700">
          {content}
        </p>
        {translateBlock}
      </>
    );
  }

  // Images alone (common with a voice memo) must still render — stripHtml ignores <img>.
  const hasBody = hasRenderableTributeBody(textHtml);
  const htmlToShow = hasBody
    ? textHtml
    : mediaItems.length === 0
      ? content
      : "";

  return (
    <div
      className={
        fillImages || fitMedia
          ? "flex h-full min-h-0 flex-1 flex-col gap-3"
          : "space-y-4"
      }
    >
      {htmlToShow ? (
        <div
          ref={(node) => decorateImages(node)}
          onClick={handleBodyClick}
          onKeyDown={handleBodyKeyDown}
          className={
            fillImages || fitMedia ? "flex min-h-0 flex-1 flex-col" : undefined
          }
        >
          <div
            className={`tribute-content leading-relaxed text-stone-700 ${
              fillImages
                ? "tribute-content--fill flex min-h-0 flex-1 flex-col"
                : fitMedia
                  ? "tribute-content--media flex min-h-0 flex-1 flex-col"
                  : ""
            }`}
            dangerouslySetInnerHTML={{
              __html: sanitizeTributeHtml(htmlToShow),
            }}
          />
        </div>
      ) : null}

      {mediaItems.map((item, avIndex) => (
        <div
          key={item.id}
          className={`overflow-hidden rounded-xl border border-stone-200 bg-white p-3 shadow-sm ${
            fitMedia ? "shrink-0" : ""
          }`}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
              {item.kind === "audio" ? "Voice message" : "Video message"}
            </p>
            {onDeleteMedia && (
              <button
                type="button"
                onClick={() => onDeleteMedia(avIndex)}
                className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
              >
                {deleteLabel}
              </button>
            )}
          </div>
          {item.kind === "audio" ? (
            <audio controls preload="metadata" src={item.src} className="w-full">
              Your browser does not support audio playback.
            </audio>
          ) : (
            <video
              controls
              playsInline
              preload="metadata"
              src={item.src}
              className="max-h-80 w-full rounded-lg bg-black"
            >
              Your browser does not support video playback.
            </video>
          )}
        </div>
      ))}

      {translateBlock}

      {lightbox &&
        typeof document !== "undefined" &&
        createPortal(
          <PhotoLightbox
            photos={lightbox.photos}
            index={lightbox.index}
            onClose={() => setLightbox(null)}
            onIndexChange={(index) =>
              setLightbox((prev) => (prev ? { ...prev, index } : prev))
            }
          />,
          document.body
        )}
    </div>
  );
}
