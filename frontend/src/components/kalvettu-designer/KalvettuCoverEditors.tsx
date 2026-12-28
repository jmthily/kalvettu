"use client";

import { KalvettuCoverDesigner } from "@/components/KalvettuCoverDesigner";
import { SectionSaveBar } from "@/components/SectionSaveBar";
import {
  buildDefaultBackCover,
  buildDefaultFrontCover,
  type BookCoverDesign,
} from "@/lib/kalvettu-book-config";
import { FocusEditLinks } from "@/components/kalvettu-designer/FocusEditLinks";
import { useKalvettuDesigner } from "@/components/kalvettu-designer/KalvettuDesignerContext";

const COVER_COPY = {
  front: {
    editKey: "frontCover",
    title: "1. Front Cover Page Design (முன் அட்டை)",
    subtitle:
      "Drag images and text on the A5 canvas. Under the canvas, choose parchment and a deity, or upload new images.",
    previewFolio: "01",
  },
  back: {
    editKey: "backCover",
    title: "10. Back Cover Page — கீதாசாரம் (Keethasaram)",
    subtitle:
      "Last page / back cover of the Kalvettu book. Freeform A5 canvas with parchment and deity under the canvas.",
    previewFolio: undefined,
  },
} as const;

export function KalvettuCoverEditor({ side }: { side: "front" | "back" }) {
  const {
    editFocus,
    workspacePath,
    showEdit,
    memorial,
    frontCover,
    setFrontCover,
    backCover,
    setBackCover,
    pageFrame,
    coverTopUrl,
    coverBottomUrl,
    allMedia,
    uploadKalvettuImage,
    isVis,
    setVis,
    markDirty,
    handleSave,
    saving,
    dirty,
  } = useKalvettuDesigner();

  const copy = COVER_COPY[side];
  const design = side === "front" ? frontCover : backCover;
  if (!showEdit(copy.editKey) || !design) return null;
  if (side === "front" && !memorial) return null;

  const defaultDesign =
    side === "front" && memorial
      ? buildDefaultFrontCover(memorial)
      : buildDefaultBackCover();

  function onChange(next: BookCoverDesign) {
    if (side === "front") setFrontCover(next);
    else setBackCover(next);
    markDirty();
  }

  return (
    <>
      <div className="mb-2 flex justify-end">
        <FocusEditLinks
          href={`${workspacePath}?edit=${copy.editKey}`}
          largeWorkspace={editFocus === copy.editKey}
        />
      </div>
      <KalvettuCoverDesigner
        title={copy.title}
        subtitle={copy.subtitle}
        design={design}
        defaultDesign={defaultDesign}
        coverTopUrl={coverTopUrl}
        coverBottomUrl={coverBottomUrl}
        media={allMedia}
        onUploadImage={uploadKalvettuImage}
        visible={isVis(copy.editKey)}
        onToggleVisible={(v) => setVis(copy.editKey, v)}
        onChange={onChange}
        pageFrame={pageFrame}
        previewFolio={copy.previewFolio}
      />
      <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
    </>
  );
}
