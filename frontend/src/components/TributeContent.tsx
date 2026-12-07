"use client";

import { useMemo } from "react";
import {
  isHtmlContent,
  listTributeMedia,
  sanitizeTributeHtml,
  splitTributeAv,
} from "@/lib/tribute-html";

/**
 * Renders tribute text plus any attached voice/video so public visitors
 * can play recordings anytime from the memorial wall / book view.
 */
export function TributeContent({ content }: { content: string }) {
  const { textHtml, avHtml } = useMemo(() => {
    if (!isHtmlContent(content)) {
      return { textHtml: "", avHtml: [] as string[] };
    }
    return splitTributeAv(content);
  }, [content]);

  const mediaItems = useMemo(
    () => listTributeMedia(avHtml.join("")),
    [avHtml]
  );

  if (!isHtmlContent(content)) {
    return (
      <p className="whitespace-pre-wrap leading-relaxed text-stone-700">{content}</p>
    );
  }

  const hasText = textHtml.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().length > 0;

  return (
    <div className="space-y-4">
      {hasText && (
        <div
          className="tribute-content leading-relaxed text-stone-700"
          dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(textHtml) }}
        />
      )}

      {mediaItems.length > 0 && (
        <div className="space-y-3">
          {mediaItems.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-xl border border-stone-200 bg-white p-3 shadow-sm"
            >
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
                {item.kind === "audio"
                  ? "Voice message"
                  : item.kind === "video"
                    ? "Video message"
                    : "Photo"}
              </p>
              {item.kind === "audio" && item.src ? (
                <audio
                  controls
                  preload="metadata"
                  src={item.src}
                  className="w-full"
                >
                  Your browser does not support audio playback.
                </audio>
              ) : item.kind === "video" && item.src ? (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={item.src}
                  className="max-h-80 w-full rounded-lg bg-black"
                >
                  Your browser does not support video playback.
                </video>
              ) : item.kind === "image" && item.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.src}
                  alt={item.label}
                  className="max-h-80 w-full rounded-lg object-contain"
                />
              ) : null}
            </div>
          ))}
        </div>
      )}

      {/* Fallback: if split missed media still in HTML, render sanitized full content */}
      {!hasText && mediaItems.length === 0 && (
        <div
          className="tribute-content leading-relaxed text-stone-700"
          dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(content) }}
        />
      )}
    </div>
  );
}
