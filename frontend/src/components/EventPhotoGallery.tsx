"use client";

import { useState } from "react";
import Image from "next/image";
import type { MemorialEventPhoto } from "@/lib/types";
import { PhotoLightbox } from "@/components/PhotoLightbox";

type Size = "sm" | "md" | "lg";

const sizeClass: Record<Size, string> = {
  sm: "h-20 w-20",
  md: "h-28 w-28 sm:h-32 sm:w-32",
  lg: "h-28 w-28 sm:h-40 sm:w-40 md:h-48 md:w-48",
};

export function EventPhotoGallery({
  photos,
  size = "md",
  label,
}: {
  photos?: MemorialEventPhoto[];
  size?: Size;
  label?: string;
}) {
  const list = photos ?? [];
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (list.length === 0) return null;

  return (
    <>
      {label && (
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-500">
          {label}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {list.map((photo, i) => (
          <button
            key={photo.fileKey}
            type="button"
            className={`relative overflow-hidden rounded-lg border border-stone-200 bg-stone-100 transition hover:border-maroon-400 hover:ring-2 hover:ring-maroon-100 ${sizeClass[size]}`}
            onClick={() => setOpenIndex(i)}
            aria-label={`View photo ${i + 1} larger`}
          >
            <Image
              src={photo.url}
              alt=""
              fill
              className="object-cover"
              unoptimized
            />
          </button>
        ))}
      </div>

      {openIndex != null && (
        <PhotoLightbox
          photos={list.map((p) => ({ src: p.url, alt: "Event photo" }))}
          index={openIndex}
          onClose={() => setOpenIndex(null)}
          onIndexChange={setOpenIndex}
        />
      )}
    </>
  );
}
