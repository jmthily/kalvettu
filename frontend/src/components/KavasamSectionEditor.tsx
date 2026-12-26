"use client";

import { useMemo, useState } from "react";
import { KalvettuBookLeafPreview } from "@/components/KalvettuCoverDesigner";
import { KavasamBookLeaf } from "@/components/KavasamBookLeaf";
import { HymnLibraryControls } from "@/components/HymnLibraryControls";
import { CanvasRichTextField } from "@/components/CanvasRichTextField";
import { NumberStepper } from "@/components/NumberStepper";
import { useKavasamBookChunks } from "@/hooks/useKavasamBookChunks";
import {
  collectKavasamHtml,
  collectKavasamImageRef,
  collectKavasamStyle,
  collectKavasamText,
  kavasamHtmlToText,
  KAVASAM_HEADING,
  type KavasamFlowStyle,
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
  onChangeStyle,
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
  onChangeText: (text: string, html: string) => void;
  onChangeStyle: (patch: Partial<KavasamFlowStyle>) => void;
  onApplyDefault: () => void;
}) {
  const sourceHtml = collectKavasamHtml(data);
  const sourceText = collectKavasamText(data);
  const flowKey = [
    data?.formatting?.fontSize ?? "",
    data?.formatting?.color ?? "",
    data?.formatting?.bold ?? "",
    data?.formatting?.italic ?? "",
    data?.formatting?.align ?? "",
    data?.formatting?.kavasamBoxXPct ?? "",
    data?.formatting?.kavasamBoxYPct ?? "",
    data?.formatting?.kavasamBoxWidthPct ?? "",
    data?.formatting?.kavasamBoxHeightPct ?? "",
    sourceHtml,
  ].join("|");
  const flow = useMemo(
    () => collectKavasamStyle(data),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flowKey]
  );
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const resolvedImage =
    imageUrl ||
    resolveCoverImageSrc(collectKavasamImageRef(data), { media }) ||
    collectKavasamImageRef(data);
  const chunks = useKavasamBookChunks(sourceHtml, resolvedImage, flow);

  const previewPages = useMemo(
    () =>
      chunks.map((chunk, index) => (
        <KavasamBookLeaf
          key={`kavasam-preview-${index}`}
          text={chunk}
          imageUrl={resolvedImage}
          style={flow}
        />
      )),
    [chunks, resolvedImage, flow]
  );

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg text-maroon-800">
            4.7 {KAVASAM_HEADING} (Skanda Sashti Kavasam)
          </h3>
          <p className="mt-1 text-sm text-stone-600">
            Paste or edit the full kavasam here. Select a heading or line to
            make it bold, italic, a different size, or left, centre, or right
            aligned. Font size and the text box position reflow the A5 pages
            automatically. Preview matches the online book.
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

      <div className="mt-3">
        <CanvasRichTextField
          html={sourceHtml}
          text={sourceText}
          wholeBold={flow.bold}
          wholeItalic={flow.italic}
          allowSelectionSize
          allowSelectionAlign
          selectionFormatOnly
          editorClassName="min-h-[16rem] max-h-[28rem] overflow-y-auto whitespace-pre-wrap"
          onChange={({ html }) =>
            onChangeText(kavasamHtmlToText(html) || defaultText, html)
          }
          onWholeFormat={(patch) => onChangeStyle(patch)}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <NumberStepper
          label="Font size"
          suffix="px"
          value={flow.fontSize}
          min={8}
          max={28}
          step={0.5}
          onChange={(fontSize) => onChangeStyle({ fontSize })}
        />
        <NumberStepper
          label="X"
          suffix="%"
          value={flow.xPct}
          min={4}
          max={70}
          step={0.5}
          onChange={(xPct) => onChangeStyle({ xPct })}
        />
        <NumberStepper
          label="Y"
          suffix="%"
          value={flow.yPct}
          min={12}
          max={60}
          step={0.5}
          onChange={(yPct) => onChangeStyle({ yPct })}
        />
        <NumberStepper
          label="Width"
          suffix="%"
          value={flow.widthPct}
          min={20}
          max={90}
          step={0.5}
          onChange={(widthPct) => onChangeStyle({ widthPct })}
        />
        <NumberStepper
          label="Height"
          suffix="%"
          value={flow.heightPct}
          min={20}
          max={80}
          step={0.5}
          onChange={(heightPct) => onChangeStyle({ heightPct })}
        />
      </div>

      <div className="mt-3">
        <HymnLibraryControls
          category={categoryForThothiramKey("skanthaSashtiKavasam")}
          categories={poolCategoriesForThothiramKey("skanthaSashtiKavasam")}
          allowMultiple={false}
          currentText={sourceText}
          currentTitle={KAVASAM_HEADING}
          memorialId={memorialId}
          memorialName={memorialName}
          onApplyText={(text) => onChangeText(text, "")}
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
