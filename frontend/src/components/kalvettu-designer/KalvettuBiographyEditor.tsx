"use client";

import { BiographyBody } from "@/components/BiographyBody";
import { BiographyBookLeaf } from "@/components/BiographyBookLeaf";
import { KalvettuSectionEditor } from "@/components/KalvettuSectionDesigner";
import { SectionSaveBar } from "@/components/SectionSaveBar";

import { useKalvettuDesigner } from "@/components/kalvettu-designer/KalvettuDesignerContext";

export function KalvettuBiographyEditor() {
  const {
    editFocus,
    workspacePath,
    showEdit,
    allMedia,
    biography,
    setBiographyDesignerPage,
    pageFrame,
    markDirty,
    uploadKalvettuImage,
    handleSave,
    saving,
    dirty,
    coverTopUrl,
    coverBottomUrl,
    isVis,
    setVis,
    styleOf,
    setStyleOf,
    renderSectionExtraPages,
    biographyStyle,
    biographyHeading,
    biographyBookChunks,
    biographyPageIndex,
    biographyCurrentChunk,
    biographyCanvasHtml,
    biographyCanvasText,
    biographyCanvasHeading,
    biographyLayout,
    updateBiographyDesignerChunk,
  } = useKalvettuDesigner();

  return (
    <>
        {/* 5. Biography & Memories / Tributes */}
        {showEdit("biography") && (
        <div className="space-y-0">
        <KalvettuSectionEditor
          title="5. Biography / Life Story"
          pageHeading="Biography"
          subtitle="Life story — appears before Memories & Tributes. A long biography continues on the next book pages automatically. Every automatic leaf is listed below so you can open and edit it. Select a line to change bold, italic, or font."
          editKey="biography"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "biography"}
          startExpanded
          placeholder="Write the biography…"
          value={biography}
          canvasText={biographyCanvasText || biography}
          canvasHtml={biographyCanvasHtml}
          canvasHeading={biographyCanvasHeading}
          canvasPageIndex={biographyPageIndex}
          canvasPageCount={biographyBookChunks.length}
          onCanvasPageChange={setBiographyDesignerPage}
          previewPages={
            biographyBookChunks.length > 1
              ? biographyBookChunks.map((chunk, chunkIdx) => {
                  const pageTitle =
                    chunkIdx === 0
                      ? biographyHeading
                      : `${biographyHeading} (${chunkIdx + 1})`;
                  return biographyLayout.fromCanvas ? (
                    <BiographyBookLeaf
                      key={`bio-preview-${chunkIdx}`}
                      heading={pageTitle}
                      content={chunk}
                      style={biographyStyle}
                      showHeading={biographyStyle.showHeading !== false}
                    />
                  ) : (
                    <div
                      key={`bio-preview-${chunkIdx}`}
                      className="kalvettu-biography-leaf min-h-0 overflow-hidden"
                    >
                      {pageTitle.trim() ? (
                        <h2 className="mb-4 text-center font-serif text-xl text-maroon-800 sm:mb-5 sm:text-2xl">
                          {pageTitle}
                        </h2>
                      ) : null}
                      <BiographyBody content={chunk} emptyLabel="" />
                    </div>
                  );
                })
              : undefined
          }
          previewContent={
            biographyBookChunks.length > 1 || biographyLayout.fromCanvas ? (
              biographyLayout.fromCanvas ? (
                <BiographyBookLeaf
                  heading={biographyCanvasHeading}
                  content={biographyCurrentChunk}
                  style={biographyStyle}
                  showHeading={biographyStyle.showHeading !== false}
                />
              ) : (
                <div className="kalvettu-biography-leaf min-h-0 overflow-hidden">
                  {biographyCanvasHeading.trim() ? (
                    <h2 className="mb-4 text-center font-serif text-xl text-maroon-800 sm:mb-5 sm:text-2xl">
                      {biographyCanvasHeading}
                    </h2>
                  ) : null}
                  <BiographyBody
                    content={biographyCurrentChunk}
                    emptyLabel=""
                  />
                </div>
              )
            ) : undefined
          }
          style={styleOf("biography")}
          visible={isVis("biography")}
          lang="en"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={6}
          readOnlyNote="Font size and X/Y on this canvas apply to every biography leaf. Click a biography page to edit that leaf. Select a line in Selected Text to change bold, italic, or font."
          onToggleVisible={(v) => setVis("biography", v)}
          onChangeText={updateBiographyDesignerChunk}
          onChangeStyle={(next) => setStyleOf("biography", next)}
          onClear={() => {
            setStyleOf("biography", {});
            markDirty();
          }}
        />
        {renderSectionExtraPages("biography", "Biography", "en")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}
    </>
  );
}
