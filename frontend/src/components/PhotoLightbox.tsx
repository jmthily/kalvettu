"use client";

import { useEffect } from "react";
import Image from "next/image";

type Photo = { src: string; alt?: string };

export function PhotoLightbox({
  photos,
  index,
  onClose,
  onIndexChange,
}: {
  photos: Photo[];
  index: number;
  onClose: () => void;
  onIndexChange: (next: number) => void;
}) {
  const current = photos[index];
  const hasMany = photos.length > 1;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && hasMany) {
        onIndexChange((index + 1) % photos.length);
      }
      if (e.key === "ArrowLeft" && hasMany) {
        onIndexChange((index - 1 + photos.length) % photos.length);
      }
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [hasMany, index, onClose, onIndexChange, photos.length]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      onClick={onClose}
    >
      <button
        type="button"
        className="absolute right-4 top-4 rounded-lg bg-white/15 px-3 py-1.5 text-sm text-white hover:bg-white/25"
        onClick={onClose}
      >
        Close
      </button>

      {hasMany && (
        <>
          <button
            type="button"
            className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/15 px-3 py-2 text-white hover:bg-white/25 sm:left-6"
            aria-label="Previous photo"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((index - 1 + photos.length) % photos.length);
            }}
          >
            ←
          </button>
          <button
            type="button"
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/15 px-3 py-2 text-white hover:bg-white/25 sm:right-6"
            aria-label="Next photo"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((index + 1) % photos.length);
            }}
          >
            →
          </button>
        </>
      )}

      <div
        className="relative max-h-[85vh] w-full max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative mx-auto aspect-auto h-[70vh] w-full sm:h-[80vh]">
          <Image
            src={current.src}
            alt={current.alt || "Event photo"}
            fill
            className="object-contain"
            unoptimized
            sizes="100vw"
            priority
          />
        </div>
        {hasMany && (
          <p className="mt-3 text-center text-sm text-white/80">
            {index + 1} / {photos.length}
          </p>
        )}
      </div>
    </div>
  );
}
