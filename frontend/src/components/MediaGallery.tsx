"use client";

import { useMemo, useState } from "react";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import type { MediaItem } from "@/lib/types";

function preventSave(e: React.SyntheticEvent) {
  e.preventDefault();
}

export function MediaGallery({
  items,
  protect = true,
}: {
  items: MediaItem[];
  protect?: boolean;
}) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const photoItems = useMemo(
    () => items.filter((i) => i.mediaType === "photo" && Boolean(i.fileUrl)),
    [items]
  );

  const lightboxPhotos = useMemo(
    () =>
      photoItems.map((i) => ({
        src: i.fileUrl!,
        alt: i.caption || "Photo",
        caption: i.caption || undefined,
      })),
    [photoItems]
  );

  if (items.length === 0) return null;

  return (
    <>
      <div
        className={`grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 ${
          protect ? "media-protected" : ""
        }`}
        onContextMenu={protect ? preventSave : undefined}
      >
        {items.map((item) => {
          const photoIndex =
            item.mediaType === "photo" && item.fileUrl
              ? photoItems.findIndex((p) => p.mediaId === item.mediaId)
              : -1;
          return (
            <div
              key={item.mediaId}
              className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm"
            >
              {item.mediaType === "photo" && item.fileUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    if (photoIndex >= 0) setLightboxIdx(photoIndex);
                  }}
                  aria-label={item.caption ? `View full photo: ${item.caption}` : "View full photo"}
                  className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden bg-cream-50 focus:outline-none focus:ring-2 focus:ring-maroon-500"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.fileUrl}
                    alt={item.caption || "Photo"}
                    draggable={false}
                    onDragStart={protect ? preventSave : undefined}
                    className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </button>
              ) : item.mediaType === "video" && item.fileUrl ? (
                <video
                  src={item.fileUrl}
                  controls
                  controlsList={protect ? "nodownload noplaybackrate" : undefined}
                  disablePictureInPicture={protect}
                  playsInline
                  onContextMenu={protect ? preventSave : undefined}
                  className="aspect-video w-full bg-black object-contain"
                />
              ) : item.mediaType === "audio" && item.fileUrl ? (
                <div className="flex aspect-video w-full items-center justify-center bg-cream-100 p-3 sm:p-4">
                  <audio
                    src={item.fileUrl}
                    controls
                    controlsList={protect ? "nodownload" : undefined}
                    onContextMenu={protect ? preventSave : undefined}
                    className="w-full max-w-full"
                  />
                </div>
              ) : null}
              {item.caption && (
                <div className="p-3">
                  <p className="break-words text-sm text-stone-700">{item.caption}</p>
                </div>
              )}
              {item.mediaType === "audio" && !item.caption && (
                <div className="p-3">
                  <p className="text-sm text-stone-500">Voice recording</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {lightboxIdx !== null && lightboxPhotos.length > 0 && (
        <PhotoLightbox
          photos={lightboxPhotos}
          index={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onIndexChange={setLightboxIdx}
          protect={protect}
        />
      )}
    </>
  );
}
