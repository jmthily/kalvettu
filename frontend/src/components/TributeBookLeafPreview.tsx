"use client";

import { AutoFitTributeLeaf } from "@/components/AutoFitTributeLeaf";
import { TributeCard } from "@/components/TributeCard";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import {
  fitTributeBookStyleForLeaf,
  splitTributeForBook,
  tributeLeafRenderStyle,
  type TributeBookLeaf,
} from "@/lib/book-tributes";
import {
  resolveTributeBookStyle,
  type TributeBookPageStyle,
  type TributesBookConfig,
} from "@/lib/kalvettu-book-config";
import type { MediaItem } from "@/lib/types";

/** One A5 Memories & Tributes leaf, matching Kalvettu book view. */
export function TributeBookLeafPreview({
  leaf,
  tributesBook,
  media,
  styleForTribute,
}: {
  leaf: TributeBookLeaf;
  tributesBook?: TributesBookConfig | null;
  media?: MediaItem[];
  /** Optional live style resolver for unsaved designer edits. */
  styleForTribute?: (tributeId: string) => TributeBookPageStyle;
}) {
  const first = leaf.tributes[0];
  if (!first) {
    return (
      <p className="p-3 text-center text-xs text-stone-400">
        No tribute content to preview
      </p>
    );
  }

  const styleOf = (tributeId: string): TributeBookPageStyle =>
    styleForTribute?.(tributeId) ??
    resolveTributeBookStyle(tributesBook, tributeId);

  const baseFirstStyle = styleOf(first.tributeId);
  const firstStyle =
    leaf.fillFontSize != null
      ? tributeLeafRenderStyle(leaf, baseFirstStyle)
      : leaf.shared
        ? baseFirstStyle
        : fitTributeBookStyleForLeaf(
            first,
            baseFirstStyle,
            leaf.content ?? first.message ?? "",
            leaf.part > 1
          );
  const bgUrl = firstStyle.backgroundImageRef
    ? resolveCoverImageSrc(firstStyle.backgroundImageRef, { media: media })
    : null;

  const body = leaf.shared ? (
    <div className="flex flex-col gap-2">
      {leaf.tributes.map((t, i) => {
        const tStyle = {
          ...tributeLeafRenderStyle(leaf, styleOf(t.tributeId)),
          pageMode: "one" as const,
        };
        const part = splitTributeForBook(t, tStyle)[0];
        return (
          <div
            key={t.tributeId}
            className={i > 0 ? "border-t border-stone-300/70 pt-2" : undefined}
          >
            <TributeCard
              tribute={t}
              bookMode
              fillLeaf={false}
              bookStyle={tStyle}
              backgroundUrl={i === 0 ? bgUrl : null}
              bookPart={{ part: 1, totalParts: 1 }}
              contentOverride={part?.content}
            />
          </div>
        );
      })}
    </div>
  ) : (
    <TributeCard
      tribute={first}
      bookMode
      imageOnly={Boolean(leaf.imageOnly)}
      fitMedia={Boolean(leaf.fitMedia)}
      bookStyle={firstStyle}
      backgroundUrl={bgUrl}
      bookPart={{
        part: leaf.part,
        totalParts: leaf.totalParts,
      }}
      contentOverride={leaf.content}
    />
  );

  return (
    <div className="h-full min-h-0 w-full">
      <AutoFitTributeLeaf
        preferredFontSize={firstStyle.fontSize}
        imageOnly={Boolean(leaf.imageOnly)}
        fitMedia={Boolean(leaf.fitMedia)}
      >
        {body}
      </AutoFitTributeLeaf>
    </div>
  );
}
