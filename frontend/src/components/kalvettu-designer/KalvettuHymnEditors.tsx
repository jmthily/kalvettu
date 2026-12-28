"use client";

import Link from "next/link";
import { KalvettuSectionEditor } from "@/components/KalvettuSectionDesigner";
import { KavasamSectionEditor } from "@/components/KavasamSectionEditor";
import { HymnLibraryControls } from "@/components/HymnLibraryControls";
import { SectionSaveBar } from "@/components/SectionSaveBar";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import {
  collectKavasamHtml,
  collectKavasamImageRef,
  collectKavasamText,
} from "@/lib/book-kavasam";
import {
  THOTHIRAM_SECTIONS,
  type KalvettuSectionId,
  type SectionPageStyle,
  type ThothiramContinuationPage,
} from "@/lib/kalvettu-book-config";
import {
  THOTHIRAM_HYMN_DEFAULTS,
  buildThothiramSectionFromDefaults,
} from "@/lib/kalvettu-hymn-defaults";
import {
  allowsMultiplePoolHymns,
  categoryForThothiramKey,
  poolCategoriesForThothiramKey,
} from "@/lib/hymn-library";

import { useKalvettuDesigner } from "@/components/kalvettu-designer/KalvettuDesignerContext";

export function KalvettuHymnEditors() {
  const {
    id,
    editFocus,
    workspacePath,
    memorial,
    allMedia,
    pageFrame,
    thothiram,
    setThothiram,
    markDirty,
    uploadKalvettuImage,
    handleSave,
    saving,
    dirty,
    openThothiramGroup,
    setOpenThothiramGroup,
    coverTopUrl,
    coverBottomUrl,
    isVis,
    setVis,
    styleOf,
    setStyleOf,
    updateThothiram,
  } = useKalvettuDesigner();

  return (
    <>
        {/* 4. தோத்திரப் பாடல்கள் (4.1 - 4.7) — unified editors + default hymn contents */}
        {(!editFocus || editFocus.startsWith("thothiram.")) && (
        <div className="space-y-3 rounded-xl border border-gold-300/70 bg-cream-50/40 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2 px-1">
            <div>
              <h2 className="font-medium text-maroon-900">
                4. தோத்திரப் பாடல்கள் (Thothirappadalkal · 7 hymns)
              </h2>
              <p className="text-xs text-stone-500">
                Defaults included for 4.1–4.7 (multi-page where noted). Edit
                each hymn on the freeform A5 canvas, then choose parchment and
                a deity under the canvas. Add another page next to any hymn. Shared தேவாரம் /
                thothiram texts live in the{" "}
                <Link
                  href="/dashboard/hymn-library"
                  className="underline hover:text-maroon-800"
                >
                  hymn pool
                </Link>
                .
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenThothiramGroup((v) => !v)}
              className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
            >
              {openThothiramGroup ? "▾ Collapse" : "▸ Expand hymns"}
            </button>
          </div>

          {(openThothiramGroup || editFocus.startsWith("thothiram.")) &&
            THOTHIRAM_SECTIONS.filter(
              (sec) =>
                !editFocus || editFocus === `thothiram.${sec.key}`
            ).map((sec) => {
            const secId = `thothiram.${sec.key}` as KalvettuSectionId;
            const data = thothiram[sec.key];
            const continuations = data?.continuationPages ?? [];
            const mergedStyle: SectionPageStyle = {
              ...(data?.formatting ?? {}),
              ...(styleOf(secId) ?? {}),
              imageRef:
                styleOf(secId).imageRef ??
                data?.formatting?.imageRef ??
                data?.deityImage,
              imagePosition:
                styleOf(secId).imagePosition ??
                data?.formatting?.imagePosition ??
                data?.imagePosition ??
                "top",
            };
            if (sec.key === "skanthaSashtiKavasam") {
              const kavasamImage =
                resolveCoverImageSrc(collectKavasamImageRef(data), {
                  media: allMedia,
                }) ?? collectKavasamImageRef(data);
              return (
                <div key={sec.key} className="space-y-2">
                  <KavasamSectionEditor
                    data={data}
                    visible={isVis(secId)}
                    imageUrl={kavasamImage}
                    media={allMedia}
                    memorialId={id}
                    memorialName={memorial?.fullName}
                    defaultText={
                      THOTHIRAM_HYMN_DEFAULTS[sec.key]?.pages[0]?.text ?? ""
                    }
                    onToggleVisible={(v) => setVis(secId, v)}
                    onApplyDefault={() => {
                      const built = buildThothiramSectionFromDefaults(sec.key);
                      updateThothiram(sec.key, {
                        ...built,
                        formatting: {
                          ...(built.formatting ?? {}),
                          kavasamFlow: true,
                          richHtml: undefined,
                          kavasamBoxXPct: undefined,
                          kavasamBoxYPct: undefined,
                          kavasamBoxWidthPct: undefined,
                          kavasamBoxHeightPct: undefined,
                        },
                      });
                    }}
                    onChangeText={(text, html) => {
                      updateThothiram(sec.key, {
                        text,
                        continuationPages: [],
                        formatting: {
                          ...(data?.formatting ?? {}),
                          kavasamFlow: true,
                          richHtml: html || undefined,
                          customCanvas: data?.formatting?.customCanvas
                            ? {
                                ...data.formatting.customCanvas,
                                useCustom: false,
                              }
                            : data?.formatting?.customCanvas,
                        },
                      });
                    }}
                    onChangeStyle={(patch) => {
                      const flowText = collectKavasamText(data);
                      const flowHtml = collectKavasamHtml(data);
                      updateThothiram(sec.key, {
                        text: flowText,
                        continuationPages: [],
                        formatting: {
                          ...(data?.formatting ?? {}),
                          kavasamFlow: true,
                          richHtml: data?.formatting?.richHtml?.trim()
                            ? data.formatting.richHtml
                            : flowHtml,
                          fontSize: patch.fontSize ?? data?.formatting?.fontSize,
                          color: patch.color ?? data?.formatting?.color,
                          bold: patch.bold ?? data?.formatting?.bold,
                          italic: patch.italic ?? data?.formatting?.italic,
                          align: patch.align ?? data?.formatting?.align,
                          kavasamBoxXPct:
                            patch.xPct ?? data?.formatting?.kavasamBoxXPct,
                          kavasamBoxYPct:
                            patch.yPct ?? data?.formatting?.kavasamBoxYPct,
                          kavasamBoxWidthPct:
                            patch.widthPct ??
                            data?.formatting?.kavasamBoxWidthPct,
                          kavasamBoxHeightPct:
                            patch.heightPct ??
                            data?.formatting?.kavasamBoxHeightPct,
                          customCanvas: data?.formatting?.customCanvas
                            ? {
                                ...data.formatting.customCanvas,
                                useCustom: false,
                              }
                            : data?.formatting?.customCanvas,
                        },
                      });
                    }}
                  />
                  <SectionSaveBar
                    onSave={handleSave}
                    saving={saving}
                    dirty={dirty}
                    label={`Save ${sec.code}`}
                  />
                </div>
              );
            }
            return (
              <div key={sec.key} className="space-y-2">
                <KalvettuSectionEditor
                  title={`${sec.code} ${sec.title} — Page 1`}
                  pageHeading={sec.tamilTitle}
                  subtitle={`${sec.subtitle} Freeform A5 canvas with parchment and deity under the canvas.`}
                  placeholder={sec.placeholder}
                  value={data?.text ?? ""}
                  style={mergedStyle}
                  visible={isVis(secId)}
                  lang="ta"
                  bookPageFrame={pageFrame}
                  coverTopUrl={coverTopUrl}
                  coverBottomUrl={coverBottomUrl}
                  media={allMedia}
                  onUploadImage={uploadKalvettuImage}
                  rows={5}
                  editKey={secId}
                  workspacePath={workspacePath}
                  largeWorkspace={editFocus === secId}
                  defaultText={
                    THOTHIRAM_HYMN_DEFAULTS[sec.key]?.pages[0]?.text
                  }
                  defaultImageRef={
                    THOTHIRAM_HYMN_DEFAULTS[sec.key]?.pages[0]?.imageRef ??
                    sec.defaultDeity
                  }
                  onApplyDefault={() => {
                    const built = buildThothiramSectionFromDefaults(sec.key);
                    updateThothiram(sec.key, built);
                    setStyleOf(secId, built.formatting ?? { layoutMode: "default" });
                  }}
                  onToggleVisible={(v) => setVis(secId, v)}
                  onChangeText={(v) => updateThothiram(sec.key, { text: v })}
                  onChangeStyle={(nextStyle) => {
                    setStyleOf(secId, nextStyle);
                    updateThothiram(sec.key, {
                      deityImage: nextStyle.imageRef,
                      imagePosition: nextStyle.imagePosition,
                      formatting: nextStyle,
                    });
                  }}
                  onClear={() => {
                    setThothiram((prev) => {
                      const next = { ...prev };
                      delete next[sec.key];
                      return next;
                    });
                    setStyleOf(secId, {});
                    markDirty();
                  }}
                />

                <HymnLibraryControls
                  category={categoryForThothiramKey(sec.key)}
                  categories={poolCategoriesForThothiramKey(sec.key)}
                  allowMultiple={allowsMultiplePoolHymns(sec.key)}
                  currentText={data?.text ?? ""}
                  currentTitle={sec.tamilTitle}
                  memorialId={id}
                  memorialName={memorial?.fullName}
                  onApplyText={(text) => {
                    updateThothiram(sec.key, { text });
                  }}
                />

                {continuations.map((cont, contIdx) => (
                  <div key={cont.id} className="relative pl-2 sm:pl-4">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-maroon-800">
                        {sec.code} continuation — Page {contIdx + 2}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Delete page ${contIdx + 2} of ${sec.tamilTitle}?`
                            )
                          ) {
                            return;
                          }
                          updateThothiram(sec.key, {
                            continuationPages: continuations.filter(
                              (p) => p.id !== cont.id
                            ),
                          });
                        }}
                        className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 hover:bg-red-100"
                      >
                        Delete page
                      </button>
                    </div>
                    <KalvettuSectionEditor
                      title={`${sec.code} ${sec.tamilTitle} — Page ${contIdx + 2}`}
                      pageHeading={
                        cont.title?.trim() ||
                        `${sec.tamilTitle} (தொடர்ச்சி ${contIdx + 2})`
                      }
                      subtitle="Continue verses on a freeform A5 canvas. Choose parchment and a deity under the canvas."
                      placeholder="Continue verses on this page…"
                      value={cont.text}
                      style={cont.formatting ?? {}}
                      visible={isVis(secId)}
                      lang="ta"
                      bookPageFrame={pageFrame}
                      coverTopUrl={coverTopUrl}
                      coverBottomUrl={coverBottomUrl}
                      media={allMedia}
                      onUploadImage={uploadKalvettuImage}
                      rows={5}
                      defaultText={
                        THOTHIRAM_HYMN_DEFAULTS[sec.key]?.pages[contIdx + 1]
                          ?.text
                      }
                      defaultImageRef={
                        THOTHIRAM_HYMN_DEFAULTS[sec.key]?.pages[contIdx + 1]
                          ?.imageRef
                      }
                      onApplyDefault={() => {
                        const pageDef =
                          THOTHIRAM_HYMN_DEFAULTS[sec.key]?.pages[contIdx + 1];
                        if (!pageDef) return;
                        updateThothiram(sec.key, {
                          continuationPages: continuations.map((p) =>
                            p.id === cont.id
                              ? {
                                  ...p,
                                  text: pageDef.text,
                                  formatting: {
                                    layoutMode: "default",
                                    align: pageDef.align ?? "center",
                                    fontSize: pageDef.fontSize ?? 13,
                                    imageRef: pageDef.imageRef,
                                    imagePosition: "top",
                                    imageHeightPct: 22,
                                  },
                                }
                              : p
                          ),
                        });
                      }}
                      onToggleVisible={(v) => setVis(secId, v)}
                      onChangeText={(v) => {
                        updateThothiram(sec.key, {
                          continuationPages: continuations.map((p) =>
                            p.id === cont.id ? { ...p, text: v } : p
                          ),
                        });
                      }}
                      onChangeStyle={(nextStyle) => {
                        updateThothiram(sec.key, {
                          continuationPages: continuations.map((p) =>
                            p.id === cont.id
                              ? { ...p, formatting: nextStyle }
                              : p
                          ),
                        });
                      }}
                      onClear={() => {
                        updateThothiram(sec.key, {
                          continuationPages: continuations.map((p) =>
                            p.id === cont.id
                              ? { ...p, text: "", formatting: {} }
                              : p
                          ),
                        });
                      }}
                    />
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const nextPage: ThothiramContinuationPage = {
                        id: `cont-${Date.now()}`,
                        text: "",
                        formatting: {},
                      };
                      updateThothiram(sec.key, {
                        continuationPages: [...continuations, nextPage],
                      });
                    }}
                    className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
                  >
                    + Add another page for {sec.tamilTitle}
                  </button>
                </div>
                <SectionSaveBar
                  onSave={handleSave}
                  saving={saving}
                  dirty={dirty}
                  label={`Save ${sec.code}`}
                />
              </div>
            );
          })}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}
    </>
  );
}
