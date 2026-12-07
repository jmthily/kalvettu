"use client";

import { useMemo } from "react";
import {
  isHtmlContent,
  listTributeMedia,
  sanitizeTributeHtml,
  splitTributeAv,
  stripHtml,
} from "@/lib/tribute-html";

/**
 * Renders tribute text plus attached voice/video for public memorial pages
 * and admin previews. Media is extracted with regex so S3 signed URLs
 * (which contain `&`) are not mangled by DOMParser.
 */
export function TributeContent({ content }: { content: string }) {
  const { textHtml, mediaItems } = useMemo(() => {
    if (!isHtmlContent(content)) {
      return { textHtml: "", mediaItems: [] as ReturnType<typeof listTributeMedia> };
    }
    const split = splitTributeAv(content);
    // Prefer AV from split; also scan full content so nothing is missed.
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

  if (!isHtmlContent(content)) {
    return (
      <p className="whitespace-pre-wrap leading-relaxed text-stone-700">{content}</p>
    );
  }

  const hasText = stripHtml(textHtml).length > 0;

  return (
    <div className="space-y-4">
      {hasText && (
        <div
          className="tribute-content leading-relaxed text-stone-700"
          dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(textHtml) }}
        />
      )}

      {mediaItems.map((item) => (
        <div
          key={item.id}
          className="overflow-hidden rounded-xl border border-stone-200 bg-white p-3 shadow-sm"
        >
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
            {item.kind === "audio" ? "Voice message" : "Video message"}
          </p>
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

      {!hasText && mediaItems.length === 0 && (
        <div
          className="tribute-content leading-relaxed text-stone-700"
          dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(content) }}
        />
      )}
    </div>
  );
}
