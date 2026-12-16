"use client";

import { useMemo } from "react";
import {
  hasRenderableTributeBody,
  isHtmlContent,
  listTributeMedia,
  sanitizeTributeHtml,
  splitTributeAv,
} from "@/lib/tribute-html";

/**
 * Renders tribute text/images plus attached voice/video.
 * Optional onDeleteMedia is for admin (or pre-submit contributor) removal.
 */
export function TributeContent({
  content,
  onDeleteMedia,
  deleteLabel = "Delete",
}: {
  content: string;
  /** When set, show a delete control on each voice/video clip (0-based AV index). */
  onDeleteMedia?: (avIndex: number) => void;
  deleteLabel?: string;
}) {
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

  if (!isHtmlContent(content)) {
    return (
      <p className="whitespace-pre-wrap leading-relaxed text-stone-700">{content}</p>
    );
  }

  // Images alone (common with a voice memo) must still render — stripHtml ignores <img>.
  const hasBody = hasRenderableTributeBody(textHtml);

  return (
    <div className="space-y-4">
      {hasBody && (
        <div
          className="tribute-content leading-relaxed text-stone-700"
          dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(textHtml) }}
        />
      )}

      {mediaItems.map((item, avIndex) => (
        <div
          key={item.id}
          className="overflow-hidden rounded-xl border border-stone-200 bg-white p-3 shadow-sm"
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

      {!hasBody && mediaItems.length === 0 && (
        <div
          className="tribute-content leading-relaxed text-stone-700"
          dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(content) }}
        />
      )}
    </div>
  );
}
