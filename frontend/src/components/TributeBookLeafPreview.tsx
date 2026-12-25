"use client";

import { TributeCard } from "@/components/TributeCard";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import {
  splitTributeForBook,
  type TributeBookLeaf,
} from "@/lib/book-tributes";
import {
  resolveTributeBookStyle,
  type TributesBookConfig,
} from "@/lib/kalvettu-book-config";
import type { MediaItem } from "@/lib/types";

/** One A5 Memories & Tributes leaf, matching Kalvettu book view. */
export function TributeBookLeafPreview({
  leaf,
  tributesBook,
  media,
}: {
  leaf: TributeBookLeaf;
  tributesBook?: TributesBookConfig | null;
  media?: MediaItem[];
}) {
  const first = leaf.tributes[0];
  if (!first) {
    return (
      <p className="p-3 text-center text-xs text-stone-400">
        No tribute content to preview
      </p>
    );
  }

  const firstStyle = resolveTributeBookStyle(tributesBook, first.tributeId);
  const bgUrl = firstStyle.backgroundImageRef
    ? resolveCoverImageSrc(firstStyle.backgroundImageRef, { media })
    : null;

  if (leaf.shared) {
    return (
      <div className="flex h-full flex-col gap-2">
        {leaf.tributes.map((t, i) => {
          const tStyle = {
            ...resolveTributeBookStyle(tributesBook, t.tributeId),
            pageMode: "one" as const,
          };
          const part = splitTributeForBook(t, tStyle)[0];
          return (
            <div
              key={t.tributeId}
              className={
                i > 0 ? "border-t border-stone-300/70 pt-2" : undefined
              }
            >
              <TributeCard
                tribute={t}
                bookMode
                bookStyle={tStyle}
                backgroundUrl={i === 0 ? bgUrl : null}
                bookPart={{ part: 1, totalParts: 1 }}
                contentOverride={part?.content}
              />
            </div>
          );
        })}
      </div>
    );
  }

  const tStyle = resolveTributeBookStyle(tributesBook, first.tributeId);
  return (
    <TributeCard
      tribute={first}
      bookMode
      bookStyle={tStyle}
      backgroundUrl={bgUrl}
      bookPart={{
        part: leaf.part,
        totalParts: leaf.totalParts,
      }}
      contentOverride={leaf.content}
    />
  );
}
