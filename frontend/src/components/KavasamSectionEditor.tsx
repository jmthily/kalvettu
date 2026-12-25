"use client";

import { useMemo, useState } from "react";
import { KalvettuBookLeafPreview } from "@/components/KalvettuCoverDesigner";
import { KavasamBookLeaf } from "@/components/KavasamBookLeaf";
import { HymnLibraryControls } from "@/components/HymnLibraryControls";
import { useKavasamBookChunks } from "@/hooks/useKavasamBookChunks";
import {
  collectKavasamImageRef,
  collectKavasamText,
  KAVASAM_HEADING,
} from "@/lib/book-kavasam";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import type { MediaItem } from "@/lib/types";
import type { ThothiramSectionData } from "@/lib/kalvettu-book-config";
import {
  categoryForThothiramKey,
  poolCategoriesForThothiramKey,
} from "@/lib/hymn-library";

export function KavasamSectionEditor({
  data,
  visible,
  imageUrl,
  media,
  memorialId,
  memorialName,
  defaultText,
  onToggleVisible,
  onChangeText,
  onApplyDefault,
}: {
  data?: ThothiramSectionData;
  visible: boolean;
  imageUrl?: string | null;
  media?: MediaItem[];
  memorialId: string;
  memorialName?: string;
  defaultText: string;
  onToggleVisible: (visible: boolean) => void;
  onChangeText: (text: string) => void;
  onApplyDefault: () => void;
}) {
  const source = collectKavasamText(data);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const resolvedImage =
    imageUrl ||
    resolveCoverImageSrc(collectKavasamImageRef(data), { media }) ||
    collectKavasamImageRef(data);
  const chunks = useKavasamBookChunks(source, resolvedImage);

  const previewPages = useMemo(
    () =>
      chunks.map((chunk, index) => (
        <KavasamBookLeaf
          key={`kavasam-preview-${index}`}
          text={chunk}
          imageUrl={resolvedImage}
        />
      )),
    [chunks, resolvedImage]
  );

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg text-maroon-800">
            4.7 {KAVASAM_HEADING} (Skanda Sashti Kavasam)
          </h3>
          <p className="mt-1 text-sm text-stone-600">
            Paste or edit the full kavasam here. The book fills each A5 leaf and
            continues onto the next page automatically. Preview matches the
            online book.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-stone-700">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => onToggleVisible(e.target.checked)}
          />
          Display in Kalvettu
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onApplyDefault}
          className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
        >
          Use default wording
        </button>
        <button
          type="button"
          onClick={() => setPreviewIndex(0)}
          className="rounded-lg border border-maroon-300 bg-maroon-50 px-2.5 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
        >
          Preview
        </button>
      </div>

      <textarea
        value={source}
        onChange={(e) => onChangeText(e.target.value)}
        rows={12}
        className="mt-3 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm leading-relaxed text-stone-800"
        lang="ta"
        placeholder={defaultText.slice(0, 80)}
      />

      <div className="mt-3">
        <HymnLibraryControls
          category={categoryForThothiramKey("skanthaSashtiKavasam")}
          categories={poolCategoriesForThothiramKey("skanthaSashtiKavasam")}
          allowMultiple={false}
          currentText={source}
          currentTitle={KAVASAM_HEADING}
          memorialId={memorialId}
          memorialName={memorialName}
          onApplyText={onChangeText}
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {previewPages.map((leaf, index) => (
          <button
            key={`kavasam-thumb-${index}`}
            type="button"
            onClick={() => setPreviewIndex(index)}
            className="overflow-hidden rounded-lg border border-stone-200 bg-cream-50 text-left"
          >
            <div className="aspect-[148/210] w-full">{leaf}</div>
            <p className="px-2 py-1 text-[11px] text-stone-600">
              {KAVASAM_HEADING}
              {chunks.length > 1 ? ` · page ${index + 1} of ${chunks.length}` : ""}
            </p>
          </button>
        ))}
      </div>

      <KalvettuBookLeafPreview
        open={previewIndex !== null}
        onClose={() => setPreviewIndex(null)}
        pageLabel={
          previewIndex === null
            ? undefined
            : `${KAVASAM_HEADING} · page ${previewIndex + 1} of ${chunks.length}`
        }
        onPrev={() =>
          setPreviewIndex((current) =>
            current === null ? 0 : Math.max(0, current - 1)
          )
        }
        onNext={() =>
          setPreviewIndex((current) =>
            current === null ? 0 : Math.min(chunks.length - 1, current + 1)
          )
        }
        canPrev={previewIndex !== null && previewIndex > 0}
        canNext={previewIndex !== null && previewIndex < chunks.length - 1}
      >
        {previewIndex !== null ? previewPages[previewIndex] : null}
      </KalvettuBookLeafPreview>
    </section>
  );
}
