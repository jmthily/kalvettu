"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { BiographyBody } from "@/components/BiographyBody";
import { BiographyBookLeaf } from "@/components/BiographyBookLeaf";
import {
  biographyLeafLayout,
  joinBiographyBookChunks,
} from "@/lib/book-biography";
import { useBiographyBookChunks } from "@/hooks/useBiographyBookChunks";
import { useTributeBookMeasureTick } from "@/hooks/useTributeBookMeasureTick";
import {
  combinedBiographyHtml,
  isHtmlContent,
  normalizeTributeHtmlForStorage,
  stripHtml,
  toEditorHtml,
} from "@/lib/tribute-html";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { UploadExistingKalvettu } from "@/components/book/UploadExistingKalvettu";
import { PlanUpgradeBanner } from "@/components/PlanUpgradeBanner";
import { memorialHasFeature } from "@/lib/plans";
import {
  connectTributePages,
  listTributeBookLeaves,
  orderBookTributes,
  sharedPagePartners,
} from "@/lib/book-tributes";
import {
  isBookCoverPhoto,
  KALVETTU_ASSET_CAPTION_PREFIX,
} from "@/lib/book-cover";
import { fileExtension } from "@/lib/file-hash";
import { formatDate } from "@/lib/utils";
import type { MediaItem, Memorial, Tribute } from "@/lib/types";
import {
  CUSTOM_PAGE_PLACEMENT_OPTIONS,
  KALVETTU_PAGE_FRAME_OPTIONS,
  KALVETTU_MOVABLE_CHAPTERS,
  THOTHIRAM_SECTIONS,
  buildDefaultBackCover,
  buildDefaultFrontCover,
  normalizeKalvettuChapterOrder,
  resolveTributeBookStyle,
  resolvedProfileTemplate,
  type BookCoverDesign,
  type BookPageBackgroundConfig,
  type CustomBookPage,
  type CustomBookPagePlacement,
  type InnerCoverConfig,
  type InnerCoverContentMode,
  type KalvettuBookConfig,
  type KalvettuMovableChapterId,
  type KalvettuPageFrameId,
  type KalvettuSectionId,
  type SectionPageStyle,
  type ThothiramContinuationPage,
  type ThothiramKey,
  type ThothiramSectionData,
  type TributeBookPageStyle,
  type TributesBookConfig,
} from "@/lib/kalvettu-book-config";
import { TributeBookStyleEditor } from "@/components/TributeBookStyleEditor";
import { TributeBookLeafPreview } from "@/components/TributeBookLeafPreview";
import {
  THOTHIRAM_HYMN_DEFAULTS,
  buildThothiramSectionFromDefaults,
  mergeEmptyThothiramWithDefaults,
} from "@/lib/kalvettu-hymn-defaults";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import { NumberStepper } from "@/components/NumberStepper";
import { SectionSaveBar } from "@/components/SectionSaveBar";
import { HymnLibraryControls } from "@/components/HymnLibraryControls";
import {
  allowsMultiplePoolHymns,
  categoryForThothiramKey,
  poolCategoriesForThothiramKey,
} from "@/lib/hymn-library";
import { KalvettuSectionEditor } from "@/components/KalvettuSectionDesigner";
import { KavasamSectionEditor } from "@/components/KavasamSectionEditor";
import {
  collectKavasamHtml,
  collectKavasamImageRef,
  collectKavasamText,
} from "@/lib/book-kavasam";
import { KalvettuProfileTemplateEditor } from "@/components/KalvettuProfileTemplate";
import { KalvettuPageNumberControls } from "@/components/KalvettuPageNumberControls";
import { FocusEditLinks } from "@/components/kalvettu-designer/FocusEditLinks";
import { KalvettuDesignerProvider } from "@/components/kalvettu-designer/KalvettuDesignerContext";
import { KalvettuCoverEditor } from "@/components/kalvettu-designer/KalvettuCoverEditors";
import { MoveButtons } from "@/components/ui/MoveButtons";
import { moveItem } from "@/lib/move-item";
import { KalvettuHymnEditors } from "@/components/kalvettu-designer/KalvettuHymnEditors";
import { KalvettuBiographyEditor } from "@/components/kalvettu-designer/KalvettuBiographyEditor";
import { KalvettuTributeEditor } from "@/components/kalvettu-designer/KalvettuTributeEditor";
import { KalvettuCustomPagesEditor } from "@/components/kalvettu-designer/KalvettuCustomPagesEditor";
import { useKalvettuUploads } from "@/hooks/useKalvettuUploads";
import { useKalvettuSave } from "@/hooks/useKalvettuSave";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

type TributeMode = "all" | "selected";
type PhotoMode = "all" | "selected";

function sortApproved(tributes: Tribute[]): Tribute[] {
  return orderBookTributes(tributes, "all", null);
}

export default function MemorialKalvettuPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const editFocus = (searchParams.get("edit") || "").trim();
  const workspacePath = `/dashboard/memorials/${id}/print`;
  const showEdit = (...keys: string[]) =>
    !editFocus || keys.some((k) => k === editFocus);
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [entitlementFeatures, setEntitlementFeatures] = useState<string[]>([]);
  const [entitlementPlanId, setEntitlementPlanId] = useState<string | null>(
    null
  );
  const [approved, setApproved] = useState<Tribute[]>([]);
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [allMedia, setAllMedia] = useState<MediaItem[]>([]);

  // Book chapters & structured config
  const [samarpanam, setSamarpanam] = useState("");
  const [biography, setBiography] = useState("");
  const [biographyHtml, setBiographyHtml] = useState("");
  const [biographyDesignerPage, setBiographyDesignerPage] = useState(0);
  const [mudivurai, setMudivurai] = useState("");
  const [frontCover, setFrontCover] = useState<BookCoverDesign | null>(null);
  const [pageBackground, setPageBackground] = useState<BookPageBackgroundConfig>({});
  const [pageFrame, setPageFrame] = useState<KalvettuPageFrameId>("classic");
  const [sectionExtraPages, setSectionExtraPages] = useState<
    Partial<Record<string, ThothiramContinuationPage[]>>
  >({});
  const [bgUploading, setBgUploading] = useState(false);
  const [backCover, setBackCover] = useState<BookCoverDesign>(() =>
    buildDefaultBackCover()
  );
  const [innerCover, setInnerCover] = useState<InnerCoverConfig>({
    shape: "oval",
    frameStyle: "ornate",
    garlandStyle: "thick",
    showSideLamps: true,
    leftLabel: "மண்ணில்",
    rightLabel: "விண்ணில்",
    thithiVenba: "",
  });
  const [thothiram, setThothiram] = useState<
    Partial<Record<ThothiramKey, ThothiramSectionData>>
  >({});
  const [visibility, setVisibility] = useState<
    Partial<Record<KalvettuSectionId, boolean>>
  >({});
  const [sectionStyles, setSectionStyles] = useState<
    Partial<Record<KalvettuSectionId, SectionPageStyle>>
  >({});
  const [nanriNavilalTamil, setNanriNavilalTamil] = useState("");
  const [acknowledgementsEnglish, setAcknowledgementsEnglish] = useState("");
  const [oorchirappu, setOorchirappu] = useState("");
  const [customPages, setCustomPages] = useState<CustomBookPage[]>([]);

  // Book tributes
  const [tributeMode, setTributeMode] = useState<TributeMode>("all");
  const [selectedTributeIds, setSelectedTributeIds] = useState<string[]>([]);
  const [tributesBook, setTributesBook] = useState<TributesBookConfig>({});
  const [chapterOrder, setChapterOrder] = useState<KalvettuMovableChapterId[]>(
    () => normalizeKalvettuChapterOrder(null)
  );
  const [openTributeStyleId, setOpenTributeStyleId] = useState<string | null>(
    null
  );
  const [tributeLeafIndex, setTributeLeafIndex] = useState(0);
  const [tributePreviewPart, setTributePreviewPart] = useState(1);

  // Book photos
  const [photoMode, setPhotoMode] = useState<PhotoMode>("all");
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  /** Share QR for online book: view vs print / Save as PDF. */
  const [bookQrMode, setBookQrMode] = useState<"view" | "print" | null>(null);

  // Collapsible panels (all collapsed by default for a clean overview)
  const [openInnerCover, setOpenInnerCover] = useState(false);
  const [openThothiramGroup, setOpenThothiramGroup] = useState(false);

  useEffect(() => {
    if (editFocus.startsWith("thothiram.")) {
      setOpenThothiramGroup(true);
    }
  }, [editFocus]);
  const [openTributes, setOpenTributes] = useState(true);
  const [openPhotos, setOpenPhotos] = useState(false);
  const [openCustomPages, setOpenCustomPages] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      api.memorials.get(id),
      api.tributes.list(id),
      api.media
        .list(id)
        .catch(() => api.media.listBook(id).catch(() => [] as MediaItem[])),
      api.billing.entitlements(id).catch(() => null),
    ])
      .then(([m, tributes, media, ent]) => {
        setEntitlementFeatures(
          Array.isArray(ent?.features)
            ? (ent.features as string[])
            : Array.isArray(m.features)
              ? m.features
              : []
        );
        setEntitlementPlanId(
          typeof ent?.planId === "string"
            ? ent.planId
            : typeof m.plan === "string"
              ? m.plan
              : null
        );
        const sortedTributes = sortApproved(tributes.filter((t) => t.approved));
        const approvedPhotos = media.filter(
          (item) =>
            item.mediaType === "photo" &&
            item.approved &&
            !isBookCoverPhoto(item, m)
        );

        setMemorial(m);
        setApproved(sortedTributes);
        setPhotos(approvedPhotos);
        setAllMedia(media);

        const cfg: KalvettuBookConfig = m.bookConfig ?? {};
        setVisibility(cfg.visibility ?? {});
        setSectionStyles(cfg.sectionStyles ?? {});
        setSamarpanam(m.bookSamarpanam ?? "");
        const nextBiographyHtml = combinedBiographyHtml(
          m.biography,
          m.lifeHistory
        );
        setBiographyHtml(nextBiographyHtml);
        setBiography(
          [m.biography, m.lifeHistory]
            .map((part) =>
              (part ?? "")
                .replace(/<[^>]*>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
            )
            .filter(Boolean)
            .join("\n\n")
        );
        setMudivurai(m.bookMudivurai ?? "");

        setFrontCover(cfg.frontCover ?? buildDefaultFrontCover(m));
        setBackCover(cfg.backCover ?? buildDefaultBackCover());

        const birthDisplay = m.dateOfBirth ? formatDate(m.dateOfBirth) : "";
        setPageBackground(cfg.pageBackground ?? {});
        setPageFrame(cfg.pageFrame ?? "classic");
        setSectionExtraPages(cfg.sectionExtraPages ?? {});
        const passDisplay = m.dateOfPassing ? formatDate(m.dateOfPassing) : "";
        setInnerCover({
          contentMode: cfg.innerCover?.contentMode ?? "classic",
          layoutSource: cfg.innerCover?.layoutSource,
          profileTemplate: cfg.innerCover?.profileTemplate,
          pageNumberPosition: cfg.innerCover?.pageNumberPosition,
          showPageNumber: cfg.innerCover?.showPageNumber,
          shape:
            cfg.innerCover?.shape ??
            (m.portraitShape === "square"
              ? "square"
              : m.portraitShape === "circle"
                ? "circle"
                : "oval"),
          frameStyle:
            cfg.innerCover?.frameStyle ??
            (m.portraitFrameStyle === "medium" ||
            m.portraitFrameStyle === "plain"
              ? m.portraitFrameStyle
              : "ornate"),
          garlandStyle:
            cfg.innerCover?.garlandStyle ??
            (m.portraitGarlandStyle && m.portraitGarlandStyle !== "none"
              ? (m.portraitGarlandStyle as "thin" | "thick" | "classic")
              : "thick"),
          showSideLamps: cfg.innerCover?.showSideLamps ?? true,
          leftLabel: cfg.innerCover?.leftLabel ?? "மண்ணில்",
          leftDate: cfg.innerCover?.leftDate ?? birthDisplay,
          rightLabel: cfg.innerCover?.rightLabel ?? "விண்ணில்",
          rightDate: cfg.innerCover?.rightDate ?? passDisplay,
          thithiVenba: cfg.innerCover?.thithiVenba ?? "",
          fontFamily: cfg.innerCover?.fontFamily ?? "serif",
          photoSize: cfg.innerCover?.photoSize,
          photoScalePct: cfg.innerCover?.photoScalePct,
          bottomFlowers: cfg.innerCover?.bottomFlowers,
          pageText: cfg.innerCover?.pageText,
          formatting: cfg.innerCover?.formatting,
        });

        setThothiram(
          mergeEmptyThothiramWithDefaults(cfg.thothiram ?? {}, {
            panchapuranam: m.bookPanchapuranam ?? undefined,
            sivapuranam: m.bookSivapuranam ?? undefined,
          })
        );

        setNanriNavilalTamil(
          cfg.nanriNavilalTamil ?? m.bookNanriNavilal ?? ""
        );
        setAcknowledgementsEnglish(cfg.acknowledgementsEnglish ?? "");
        setOorchirappu(cfg.oorchirappu ?? "");
        setCustomPages(cfg.customPages ?? []);

        setTributesBook(cfg.tributesBook ?? {});
        setChapterOrder(normalizeKalvettuChapterOrder(cfg.chapterOrder));
        const nextTributeMode: TributeMode =
          m.bookTributeMode === "selected" ? "selected" : "all";
        setTributeMode(nextTributeMode);
        const savedTributeIds = m.bookTributeIds ?? [];
        if (savedTributeIds.length > 0) {
          const known = new Set(sortedTributes.map((t) => t.tributeId));
          setSelectedTributeIds(savedTributeIds.filter((tid) => known.has(tid)));
        } else {
          setSelectedTributeIds(sortedTributes.map((t) => t.tributeId));
        }

        const nextPhotoMode: PhotoMode =
          m.bookPhotoMode === "selected" ? "selected" : "all";
        setPhotoMode(nextPhotoMode);
        const savedPhotoIds = m.bookSelectedPhotoIds ?? [];
        if (savedPhotoIds.length > 0) {
          const known = new Set(approvedPhotos.map((p) => p.mediaId));
          setSelectedPhotoIds(savedPhotoIds.filter((pid) => known.has(pid)));
        } else {
          setSelectedPhotoIds(approvedPhotos.map((p) => p.mediaId));
        }

        setDirty(false);
      })
      .catch((e) =>
        setError(
          e instanceof Error ? e.message : "Failed to load Kalvettu settings"
        )
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const previewTributes = useMemo(
    () => orderBookTributes(approved, tributeMode, selectedTributeIds),
    [approved, tributeMode, selectedTributeIds]
  );
  const tributeMeasureTick = useTributeBookMeasureTick();
  const tributeBookLeaves = useMemo(
    () => listTributeBookLeaves(previewTributes, tributesBook),
    [previewTributes, tributesBook, tributeMeasureTick]
  );
  const tributeLeafCount = tributeBookLeaves.length;
  const tributeLeafIndexSafe = Math.min(
    tributeLeafIndex,
    Math.max(0, tributeLeafCount - 1)
  );
  const currentTributeLeaf = tributeBookLeaves[tributeLeafIndexSafe];

  useEffect(() => {
    if (tributeLeafIndex !== tributeLeafIndexSafe) {
      setTributeLeafIndex(tributeLeafIndexSafe);
    }
  }, [tributeLeafIndex, tributeLeafIndexSafe]);

  function openTributeDesignerLeaf(pageIdx: number) {
    const leaf = tributeBookLeaves[pageIdx];
    if (!leaf) return;
    const tributeId = leaf.tributes[0]?.tributeId;
    setTributeLeafIndex(pageIdx);
    setTributePreviewPart(leaf.part);
    setOpenTributes(true);
    if (tributeId) {
      setOpenTributeStyleId(tributeId);
    }
  }

  function markDirty() {
    setDirty(true);
    setMessage(null);
  }

  function toggleTribute(tributeId: string) {
    markDirty();
    setSelectedTributeIds((prev) =>
      prev.includes(tributeId)
        ? prev.filter((x) => x !== tributeId)
        : [...prev, tributeId]
    );
  }

  function moveSelectedTribute(index: number, direction: -1 | 1) {
    markDirty();
    setSelectedTributeIds((prev) => moveItem(prev, index, direction));
  }

  function togglePhoto(mediaId: string) {
    markDirty();
    setSelectedPhotoIds((prev) =>
      prev.includes(mediaId)
        ? prev.filter((x) => x !== mediaId)
        : [...prev, mediaId]
    );
  }

  const { uploadKalvettuImage, handlePhotoUpload, handleDeletePhoto } =
    useKalvettuUploads({
      id,
      memorial,
      allMedia,
      photoCaption,
      media: {
        setAllMedia,
        setPhotos,
        setSelectedPhotoIds,
        setPhotoCaption,
        setUploadingPhoto,
      },
      status: { setError, setMessage, markDirty },
    });

  const { handleSave } = useKalvettuSave({
    id,
    memorial,
    draft: {
      pageBackground,
      pageFrame,
      visibility,
      sectionStyles,
      sectionExtraPages,
      customPages,
      frontCover,
      backCover,
      innerCover,
      thothiram,
      tributesBook,
      chapterOrder,
      nanriNavilalTamil,
      acknowledgementsEnglish,
      oorchirappu,
      samarpanam,
      mudivurai,
      tributeMode,
      selectedTributeIds,
      photoMode,
      selectedPhotoIds,
      biographyHtml,
    },
    status: { setMemorial, setSaving, setError, setMessage, setDirty },
  });

  const biographyStyle = styleOf("biography");
  const biographyHeading =
    biographyStyle.headingText !== undefined
      ? biographyStyle.headingText
      : "Biography";
  const biographyBookChunks = useBiographyBookChunks({
    content: biographyHtml || biography,
    style: biographyStyle,
    heading: biographyHeading,
    showHeading: biographyStyle.showHeading !== false,
    pageFrame: biographyStyle.pageFrame ?? pageFrame,
  });
  const biographyPageCount = Math.max(1, biographyBookChunks.length);
  const biographyPageIndex = Math.min(
    biographyDesignerPage,
    biographyPageCount - 1
  );
  const biographyCurrentChunk =
    biographyBookChunks[biographyPageIndex] ?? biographyBookChunks[0] ?? "";
  const biographyCanvasHtml = isHtmlContent(biographyCurrentChunk)
    ? biographyCurrentChunk
    : "";
  const biographyCanvasText = biographyCanvasHtml
    ? stripHtml(biographyCanvasHtml)
    : biographyCurrentChunk;
  const biographyCanvasHeading =
    biographyPageIndex <= 0
      ? biographyHeading
      : `${biographyHeading} (${biographyPageIndex + 1})`;
  const biographyLayout = biographyLeafLayout(biographyStyle);

  function updateBiographyDesignerChunk(next: string) {
    const html =
      isHtmlContent(biographyHtml || biography) ||
      isHtmlContent(next) ||
      biographyBookChunks.some((chunk) => isHtmlContent(chunk));
    const source =
      biographyBookChunks.length > 0 ? biographyBookChunks : [""];
    const chunks = html
      ? source.map((chunk) => toEditorHtml(chunk) || chunk)
      : [...source];
    chunks[biographyPageIndex] = html ? toEditorHtml(next) || next : next;
    const joined = joinBiographyBookChunks(chunks, html);
    setBiographyHtml(joined);
    setBiography(stripHtml(joined) || joined);
    markDirty();
  }

  if (!memorial && !error) {
    return <p className="p-6 text-stone-500">Loading…</p>;
  }

  const selectedOrderedTributes = selectedTributeIds
    .map((tid) => approved.find((t) => t.tributeId === tid))
    .filter((t): t is Tribute => Boolean(t));

  const coverTopUrl =
    allMedia.find((m) => m.mediaId === memorial?.bookCoverMediaId)?.fileUrl ??
    memorial?.profilePhotoUrl ??
    null;
  const coverBottomUrl =
    allMedia.find((m) => m.mediaId === memorial?.bookCoverBottomMediaId)
      ?.fileUrl ?? null;

  function isVis(secId: KalvettuSectionId): boolean {
    const v = visibility[secId];
    return v === undefined ? true : Boolean(v);
  }

  function setVis(secId: KalvettuSectionId, next: boolean) {
    setVisibility((prev) => ({ ...prev, [secId]: next }));
    markDirty();
  }

  function styleOf(secId: KalvettuSectionId): SectionPageStyle {
    return sectionStyles[secId] ?? {};
  }

  function setStyleOf(secId: KalvettuSectionId, next: SectionPageStyle) {
    setSectionStyles((prev) => ({ ...prev, [secId]: next }));
    markDirty();
  }

  function updateThothiram(
    key: ThothiramKey,
    patch: Partial<ThothiramSectionData>
  ) {
    setThothiram((prev) => ({
      ...prev,
      [key]: {
        text: prev[key]?.text ?? "",
        deityImage: prev[key]?.deityImage,
        imagePosition: prev[key]?.imagePosition ?? "top",
        formatting: prev[key]?.formatting,
        continuationPages: prev[key]?.continuationPages,
        ...patch,
      },
    }));
    markDirty();
  }

  function extraPagesOf(sectionKey: string): ThothiramContinuationPage[] {
    return sectionExtraPages[sectionKey] ?? [];
  }

  function setExtraPagesOf(
    sectionKey: string,
    pages: ThothiramContinuationPage[]
  ) {
    setSectionExtraPages((prev) => ({ ...prev, [sectionKey]: pages }));
    markDirty();
  }

  const sectionEditorSharedProps = {
    bookPageFrame: pageFrame,
    coverTopUrl,
    coverBottomUrl,
    media: allMedia,
    onUploadImage: uploadKalvettuImage,
  };

  function renderTextSection(
    key: KalvettuSectionId,
    section: {
      title: string;
      pageHeading: string;
      subtitle: string;
      placeholder: string;
      value: string;
      setValue: (value: string) => void;
      lang: "ta" | "en";
      rows: number;
    }
  ) {
    const { setValue, ...props } = section;
    return (
      <KalvettuSectionEditor
        {...props}
        {...sectionEditorSharedProps}
        style={styleOf(key)}
        visible={isVis(key)}
        editKey={key}
        workspacePath={workspacePath}
        largeWorkspace={editFocus === key}
        onToggleVisible={(v) => setVis(key, v)}
        onChangeText={(v) => {
          setValue(v);
          markDirty();
        }}
        onChangeStyle={(next) => setStyleOf(key, next)}
        onClear={() => {
          setValue("");
          setStyleOf(key, {});
          markDirty();
        }}
      />
    );
  }

  function renderSectionExtraPages(
    sectionKey: string,
    pageHeading: string,
    lang: "ta" | "en" = "ta"
  ) {
    const pages = extraPagesOf(sectionKey);
    return (
      <div className="space-y-2">
        {pages.map((cont, contIdx) => (
          <div key={cont.id} className="relative pl-2 sm:pl-4">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-maroon-800">
                Extra page {contIdx + 2} · {pageHeading}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (
                    !window.confirm(
                      `Delete extra page ${contIdx + 2} for ${pageHeading}?`
                    )
                  ) {
                    return;
                  }
                  setExtraPagesOf(
                    sectionKey,
                    pages.filter((p) => p.id !== cont.id)
                  );
                }}
                className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 hover:bg-red-100"
              >
                Delete page
              </button>
            </div>
            <KalvettuSectionEditor
              title={`${pageHeading} — Page ${contIdx + 2}`}
              pageHeading={
                cont.title?.trim() || `${pageHeading} (தொடர்ச்சி ${contIdx + 2})`
              }
              subtitle="Additional A5 leaf — freeform canvas with parchment and deity under the canvas."
              placeholder="Continue content on this page…"
              value={cont.text}
              style={cont.formatting ?? {}}
              visible
              lang={lang}
              {...sectionEditorSharedProps}
              rows={5}
              onToggleVisible={() => {}}
              onChangeText={(v) => {
                setExtraPagesOf(
                  sectionKey,
                  pages.map((p) => (p.id === cont.id ? { ...p, text: v } : p))
                );
              }}
              onChangeStyle={(nextStyle) => {
                setExtraPagesOf(
                  sectionKey,
                  pages.map((p) =>
                    p.id === cont.id ? { ...p, formatting: nextStyle } : p
                  )
                );
              }}
              onClear={() => {
                setExtraPagesOf(
                  sectionKey,
                  pages.map((p) =>
                    p.id === cont.id
                      ? { ...p, text: "", formatting: {} }
                      : p
                  )
                );
              }}
            />
          </div>
        ))}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              const nextPage: ThothiramContinuationPage = {
                id: `extra-${sectionKey}-${Date.now()}`,
                text: "",
                formatting: {},
              };
              setExtraPagesOf(sectionKey, [...pages, nextPage]);
            }}
            className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
          >
            + Add another page for {pageHeading}
          </button>
        </div>
      </div>
    );
  }

  const focusLabel = editFocus
    ? editFocus.startsWith("custom-")
      ? customPages.find((p) => `custom-${p.id}` === editFocus)?.title ||
        "Custom page"
      : editFocus.startsWith("thothiram.")
        ? THOTHIRAM_SECTIONS.find(
            (s) => `thothiram.${s.key}` === editFocus
          )?.title || editFocus
        : (
            {
              frontCover: "Front cover",
              samarpanam: "சமர்ப்பணம்",
              innerCover: "Memorial portrait / திதி",
              biography: "Biography",
              tributes: "Tributes",
              photos: "Photos",
              nanriNavilalTamil: "நன்றி நவிலல்",
              acknowledgementsEnglish: "Acknowledgements",
              oorchirappu: "ஊர்ச்சிறப்பு",
              mudivurai: "முடிவுரை",
              family: "Family tree",
              backCover: "Back cover",
              pageBackground: "Page background",
              pageFrame: "Page frame",
            } as Record<string, string>
          )[editFocus] || editFocus
    : null;

  const canDesigner = memorialHasFeature(
    memorial,
    "kalvettuBook",
    entitlementFeatures
  );
  const canBookPrint = memorialHasFeature(
    memorial,
    "bookPrint",
    entitlementFeatures
  );
  const canBookQr = memorialHasFeature(memorial, "bookQr", entitlementFeatures);
  const canUploadExistingKalvettu =
    canDesigner &&
    (entitlementPlanId === "kalvettu" || entitlementPlanId === "legacy");

  if (memorial && !canDesigner) {
    return (
      <DashboardShell>
        <Link
          href="/dashboard/memorials"
          className="text-sm text-maroon-700 underline"
        >
          ← Back to memorials
        </Link>
        <MemorialAdminTabs memorialId={id} active="print" plan={memorial.plan} />
        <PlanUpgradeBanner
          memorialId={id}
          plan={memorial.plan}
          planStatus={memorial.planStatus}
          grandfathered={memorial.grandfathered}
          features={entitlementFeatures}
          feature="kalvettuBook"
          title="Kalvettu book designer needs a higher plan"
        />
      </DashboardShell>
    );
  }

  const designerBag = {
    id,
    editFocus,
    workspacePath,
    showEdit,
    memorial,
    approved,
    photos,
    allMedia,
    samarpanam,
    setSamarpanam,
    biography,
    setBiography,
    biographyHtml,
    setBiographyHtml,
    biographyDesignerPage,
    setBiographyDesignerPage,
    frontCover,
    setFrontCover,
    pageFrame,
    backCover,
    setBackCover,
    thothiram,
    setThothiram,
    customPages,
    setCustomPages,
    tributeMode,
    setTributeMode,
    selectedTributeIds,
    setSelectedTributeIds,
    tributesBook,
    setTributesBook,
    openTributeStyleId,
    setOpenTributeStyleId,
    tributeLeafIndexSafe,
    tributePreviewPart,
    tributeBookLeaves,
    currentTributeLeaf,
    previewTributes,
    openTributeDesignerLeaf,
    markDirty,
    toggleTribute,
    moveSelectedTribute,
    uploadKalvettuImage,
    handleSave,
    saving,
    dirty,
    openThothiramGroup,
    setOpenThothiramGroup,
    openTributes,
    setOpenTributes,
    openCustomPages,
    setOpenCustomPages,
    selectedOrderedTributes,
    coverTopUrl,
    coverBottomUrl,
    isVis,
    setVis,
    styleOf,
    setStyleOf,
    updateThothiram,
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
  };

  return (
    <KalvettuDesignerProvider value={designerBag}>
    <DashboardShell>
      <Link
        href={editFocus ? workspacePath : "/dashboard/memorials"}
        className="text-sm text-maroon-700 underline"
      >
        {editFocus ? "← Back to full Kalvettu designer" : "← Back to memorials"}
      </Link>

      {!editFocus && (
        <MemorialAdminTabs memorialId={id} active="print" plan={memorial?.plan} />
      )}

      <SectionTitle
        title={
          editFocus
            ? `Edit page · ${focusLabel}`
            : "Kalvettu Book Designer"
        }
        subtitle={
          editFocus
            ? "Large single-page workspace — save when done, or return to the full designer."
            : "Design each page on a freeform A5 canvas. Under the canvas, choose parchment and a deity from existing uploads or upload new images. Use Edit large / New tab on any page for a bigger workspace."
        }
      />

      {!editFocus && memorial && canUploadExistingKalvettu && (
        <UploadExistingKalvettu memorialId={id} slug={memorial.slug} />
      )}

      {editFocus && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-maroon-200 bg-maroon-50/50 px-4 py-3 text-sm text-maroon-900">
          <p>
            Editing one page on a larger screen. Other chapters are hidden until
            you go back.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={workspacePath}
              className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
            >
              Full designer
            </Link>
            <a
              href={`${workspacePath}?edit=${encodeURIComponent(editFocus)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Duplicate in new tab
            </a>
          </div>
        </div>
      )}

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {memorial && (
        <div className="mb-6 rounded-xl border border-stone-200 bg-white p-4">
          <p className="font-serif text-lg text-maroon-800">
            {memorial.fullName}
          </p>
          {memorial.tamilName && (
            <p className="text-sm text-stone-600" lang="ta">
              {memorial.tamilName}
            </p>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Link
              href={`/memorial/${memorial.slug}?view=book`}
              className="inline-flex justify-center rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800"
            >
              Open online book
            </Link>
            {canBookPrint ? (
            <Link
              href={`/memorial/${memorial.slug}?view=book&print=1`}
              className="inline-flex justify-center rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50"
            >
              Open book &amp; print options
            </Link>
            ) : null}
            {canBookQr ? (
            <button
              type="button"
              onClick={() => setBookQrMode("view")}
              className="inline-flex justify-center rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-800 hover:bg-stone-50"
            >
              Share QR code
            </button>
            ) : null}
          </div>
        </div>
      )}

      <div className="space-y-4">
        {/* Chapter order */}
        {showEdit() && (
        <section className="space-y-3 rounded-xl border border-maroon-200 bg-maroon-50/30 p-4">
          <div>
            <h2 className="font-serif text-base text-maroon-900">
              Kalvettu chapter order
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              Front cover stays first and back cover stays last. Use ↑ ↓ to
              rearrange the chapters in between, then save.
            </p>
          </div>
          <ol className="space-y-1.5">
            <li className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white/70 px-3 py-2 text-sm text-stone-500">
              <span className="w-5 text-xs">—</span>
              <span>1. Front cover (fixed)</span>
            </li>
            {chapterOrder.map((id, index) => {
              const label =
                KALVETTU_MOVABLE_CHAPTERS.find((c) => c.id === id)?.label ??
                id;
              return (
                <li
                  key={id}
                  className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2"
                >
                  <span className="w-5 shrink-0 text-xs text-stone-400">
                    {index + 2}.
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-stone-800">
                    {label.replace(/^\d+\.\s*/, "")}
                  </span>
                  <MoveButtons
                    label={label}
                    index={index}
                    count={chapterOrder.length}
                    onMove={(direction) => {
                      setChapterOrder((prev) => moveItem(prev, index, direction));
                      markDirty();
                    }}
                  />
                </li>
              );
            })}
            <li className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white/70 px-3 py-2 text-sm text-stone-500">
              <span className="w-5 text-xs">—</span>
              <span>Back cover (fixed)</span>
            </li>
          </ol>
          <button
            type="button"
            onClick={() => {
              setChapterOrder(normalizeKalvettuChapterOrder(null));
              markDirty();
            }}
            className="text-[11px] text-maroon-800 underline hover:text-maroon-900"
          >
            Reset to default chapter order
          </button>
        </section>
        )}

        {/* Page Background (Colour or Uploaded Image) */}
        {showEdit("pageBackground") && (
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-base text-maroon-800">
                Kalvettu Page Background (Colour or Image)
              </h2>
              <p className="text-xs text-stone-500">
                Choose a paper colour or upload a background image for your Kalvettu book pages (applies to online Book View and Print).
              </p>
            </div>
            {(pageBackground.color || pageBackground.imageRef) && (
              <button
                type="button"
                onClick={() => {
                  setPageBackground({});
                  markDirty();
                }}
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-50"
              >
                Reset to default
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-[1fr_170px]">
            <div className="space-y-3 text-xs">
              {/* Preset paper colours + custom colour picker */}
              <div className="space-y-1.5">
                <span className="block font-medium text-stone-700">
                  Page colour
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: "Default", hex: "" },
                    { label: "Warm Cream", hex: "#fffdf8" },
                    { label: "Ivory", hex: "#fdf6e7" },
                    { label: "Soft Gold", hex: "#fbf2d8" },
                    { label: "Pale Rose", hex: "#fdf2f2" },
                    { label: "Sage Mist", hex: "#f3f7f2" },
                    { label: "Pure White", hex: "#ffffff" },
                  ].map((swatch) => {
                    const active = (pageBackground.color ?? "") === swatch.hex;
                    return (
                      <button
                        key={swatch.label}
                        type="button"
                        onClick={() => {
                          setPageBackground((prev) => ({
                            ...prev,
                            color: swatch.hex || undefined,
                          }));
                          markDirty();
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                          active
                            ? "border-maroon-600 bg-maroon-50 font-medium text-maroon-900"
                            : "border-stone-300 bg-white text-stone-700 hover:border-stone-400"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-stone-300"
                          style={{ backgroundColor: swatch.hex || "#fffdf8" }}
                        />
                        {swatch.label}
                      </button>
                    );
                  })}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-2.5 py-1 text-xs text-stone-700">
                    <span>Custom:</span>
                    <input
                      type="color"
                      value={pageBackground.color || "#fffdf8"}
                      onChange={(e) => {
                        setPageBackground((prev) => ({
                          ...prev,
                          color: e.target.value,
                        }));
                        markDirty();
                      }}
                      className="h-4 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
              </div>

              {/* Background image upload or select */}
              <div className="space-y-1.5">
                <span className="block font-medium text-stone-700">
                  Background image (optional)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={pageBackground.imageRef ?? ""}
                    onChange={(e) => {
                      setPageBackground((prev) => ({
                        ...prev,
                        imageRef: e.target.value || undefined,
                      }));
                      markDirty();
                    }}
                    className="min-w-0 max-w-full flex-1 truncate rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="">No background image</option>
                    {allMedia
                      .filter((m) => m.mediaType === "photo" && m.fileUrl)
                      .map((m) => {
                        const raw = (m.caption || "Uploaded photo")
                          .replace(/^\[kalvettu-book\]\s*/i, "")
                          .trim();
                        const label =
                          raw.length > 34 ? `${raw.slice(0, 31)}…` : raw;
                        return (
                          <option key={m.mediaId} value={`media:${m.mediaId}`}>
                            {label}
                          </option>
                        );
                      })}
                  </select>
                  <label className="inline-flex cursor-pointer items-center rounded border border-maroon-300 bg-maroon-50 px-2.5 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-100">
                    {bgUploading ? "Uploading…" : "+ Upload image"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={bgUploading}
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        setBgUploading(true);
                        try {
                          const ref = await uploadKalvettuImage(f);
                          if (ref) {
                            setPageBackground((prev) => ({
                              ...prev,
                              imageRef: ref,
                              imageOpacity: prev.imageOpacity ?? 0.25,
                            }));
                            markDirty();
                          }
                        } finally {
                          setBgUploading(false);
                        }
                      }}
                    />
                  </label>
                </div>

                {pageBackground.imageRef && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-stone-700">
                      <span>Fit:</span>
                      <select
                        value={pageBackground.imageFit ?? "cover"}
                        onChange={(e) => {
                          setPageBackground((prev) => ({
                            ...prev,
                            imageFit: e.target.value as "cover" | "contain",
                          }));
                          markDirty();
                        }}
                        className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="cover">Fill page</option>
                        <option value="contain">Fit inside</option>
                      </select>
                    </label>
                    <div className="w-[9.5rem]">
                      <NumberStepper
                        label="Opacity"
                        suffix="%"
                        value={Math.round(
                          (pageBackground.imageOpacity ?? 0.25) * 100
                        )}
                        min={5}
                        max={100}
                        step={5}
                        onChange={(pct) => {
                          setPageBackground((prev) => ({
                            ...prev,
                            imageOpacity: pct / 100,
                          }));
                          markDirty();
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPageBackground((prev) => ({
                          ...prev,
                          imageRef: undefined,
                        }));
                        markDirty();
                      }}
                      className="text-xs text-red-700 underline hover:text-red-800"
                    >
                      Remove image
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Live mini A5 preview */}
            <div className="flex flex-col items-center">
              <div
                className="relative flex aspect-[148/210] w-full max-w-[150px] flex-col items-center justify-center overflow-hidden rounded-lg border border-stone-300 p-3 text-center shadow-sm"
                style={{
                  backgroundColor: pageBackground.color || "#fffdf8",
                }}
              >
                {pageBackground.imageRef &&
                  (() => {
                    const bgSrc = resolveCoverImageSrc(pageBackground.imageRef, {
                      coverTopUrl,
                      coverBottomUrl,
                      media: allMedia,
                    });
                    return bgSrc ? (
                      <img
                        src={bgSrc}
                        alt=""
                        aria-hidden
                        className={`pointer-events-none absolute inset-0 h-full w-full ${
                          pageBackground.imageFit === "contain"
                            ? "object-contain"
                            : "object-cover"
                        }`}
                        style={{ opacity: pageBackground.imageOpacity ?? 0.25 }}
                      />
                    ) : null;
                  })()}
                <div className="relative z-10 space-y-1">
                  <p className="font-serif text-xs font-semibold text-maroon-800">
                    கல்வெட்டு
                  </p>
                  <p className="text-[10px] leading-snug text-stone-700">
                    Sample page text preview
                  </p>
                </div>
              </div>
              <span className="mt-1 text-[10px] text-stone-400">
                A5 page preview
              </span>
            </div>
          </div>
          <SectionSaveBar
            onSave={handleSave}
            saving={saving}
            dirty={dirty}
          />
        </section>
        )}

        <KalvettuCoverEditor side="front" />

        {/* Book-wide ornamental page frame (carried to every leaf; overridable per section) */}
        {showEdit("pageFrame") && (
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <div>
            <h2 className="font-serif text-base text-maroon-800">
              Kalvettu Page Frame (default for every page)
            </h2>
            <p className="text-xs text-stone-500">
              Choose one ornamental frame for the whole book. Any section can
              still override it in its editor.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {KALVETTU_PAGE_FRAME_OPTIONS.map((opt) => {
              const active = pageFrame === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setPageFrame(opt.value);
                    markDirty();
                  }}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-maroon-600 bg-maroon-50 shadow-sm"
                      : "border-stone-200 bg-cream-50/40 hover:border-stone-300"
                  }`}
                >
                  <div
                    className={`kalvettu-page-frame kalvettu-page-frame--${opt.value} mb-2 aspect-[148/210] w-full max-w-[88px] rounded`}
                  />
                  <p className="text-xs font-medium text-maroon-900">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-stone-500">{opt.description}</p>
                </button>
              );
            })}
          </div>
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}

        {/* 2. Samarpanam — full formatting, image positioning, live A5 preview & freeform canvas */}
        {showEdit("samarpanam") && (
        <div className="space-y-0">
        {renderTextSection("samarpanam", {
          title: "2. சமர்ப்பணம் (Samarpanam)",
          pageHeading: "சமர்ப்பணம்",
          subtitle: "Page 2 — family dedication. Freeform A5 canvas with parchment and deity under the canvas.",
          placeholder: "Write or paste the சமர்ப்பணம் dedication…",
          value: samarpanam,
          setValue: setSamarpanam,
          lang: "ta",
          rows: 6,
        })}
        {renderSectionExtraPages("samarpanam", "சமர்ப்பணம்", "ta")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {/* 3. Memorial Profile Photo with திதி வெண்பா + Live A5 Preview */}
        {showEdit("innerCover") && (
        <section
          className={`space-y-3 rounded-xl border p-4 transition ${
            isVis("innerCover")
              ? "border-stone-200 bg-white"
              : "border-stone-200/80 bg-stone-50/80 opacity-80"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-cream-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-maroon-400">
                  <input
                    type="checkbox"
                    checked={isVis("innerCover")}
                    onChange={(e) => setVis("innerCover", e.target.checked)}
                    className="accent-maroon-700"
                  />
                  Display in Kalvettu
                </label>
                <h2 className="font-medium text-maroon-900">
                  3. Memorial Profile Photo &amp; திதி வெண்பா (Page 3)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Use the profile template, or keep the existing freeform canvas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <FocusEditLinks
                href={`${workspacePath}?edit=innerCover`}
                largeWorkspace={editFocus === "innerCover"}
              />
              <button
                type="button"
                onClick={() => setOpenInnerCover((v) => !v)}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
              >
                {openInnerCover || editFocus === "innerCover"
                  ? "▾ Hide editor"
                  : "▸ Edit & preview"}
              </button>
            </div>
          </div>

          {(openInnerCover || editFocus === "innerCover") && (
          <div className="space-y-3 border-t border-stone-100 pt-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setInnerCover((p) => ({
                    ...p,
                    layoutSource: "template",
                    profileTemplate:
                      p.profileTemplate ??
                      resolvedProfileTemplate(p, {
                        birth: memorial?.dateOfBirth
                          ? formatDate(memorial.dateOfBirth)
                          : "",
                        passing: memorial?.dateOfPassing
                          ? formatDate(memorial.dateOfPassing)
                          : "",
                      }),
                  }));
                  markDirty();
                }}
                className={`rounded-lg px-2.5 py-1 text-xs ${
                  innerCover.layoutSource === "template"
                    ? "bg-maroon-700 text-white"
                    : "border border-stone-300 text-stone-700"
                }`}
              >
                Profile template
              </button>
              <button
                type="button"
                onClick={() => {
                  setInnerCover((p) => ({
                    ...p,
                    layoutSource: "canvas",
                  }));
                  markDirty();
                }}
                className={`rounded-lg px-2.5 py-1 text-xs ${
                  innerCover.layoutSource !== "template"
                    ? "bg-maroon-700 text-white"
                    : "border border-stone-300 text-stone-700"
                }`}
              >
                Existing configuration
              </button>
            </div>
            {innerCover.layoutSource === "template" && memorial ? (
              <KalvettuProfileTemplateEditor
                memorial={memorial}
                media={allMedia}
                innerCover={innerCover}
                pageFrame={pageFrame}
                dates={{
                  birth: memorial.dateOfBirth
                    ? formatDate(memorial.dateOfBirth)
                    : "",
                  passing: memorial.dateOfPassing
                    ? formatDate(memorial.dateOfPassing)
                    : "",
                }}
                onChange={(next) => {
                  setInnerCover(next);
                  markDirty();
                }}
              />
            ) : (
            <KalvettuSectionEditor
                title="Page 3 — freeform canvas"
                pageHeading={
                  innerCover.formatting?.headingText ??
                  memorial?.fullName ??
                  "நினைவு"
                }
                subtitle="Drag images and text on the A5 page. Under the canvas, choose parchment and a deity for this section."
                placeholder="Write திதி வெண்பா or other text for this page…"
                value={
                  innerCover.pageText ?? innerCover.thithiVenba ?? ""
                }
                style={{
                  ...(innerCover.formatting ?? {}),
                  layoutMode:
                    innerCover.contentMode === "classic"
                      ? "combination"
                      : innerCover.contentMode,
                }}
                visible={isVis("innerCover")}
                lang="ta"
              {...sectionEditorSharedProps}
                rows={5}
                startExpanded
                hideChrome
                preserveArtworkAspect
                previewFolio="03"
                onToggleVisible={(v) => setVis("innerCover", v)}
                onChangeText={(v) => {
                  setInnerCover((p) => ({
                    ...p,
                    pageText: v,
                    thithiVenba: p.thithiVenba || v,
                  }));
                  markDirty();
                }}
                onChangeStyle={(nextStyle) => {
                  setInnerCover((p) => {
                    const fromStyle = nextStyle.layoutMode;
                    const mode: InnerCoverContentMode =
                      fromStyle === "image" ||
                      fromStyle === "text" ||
                      fromStyle === "combination" ||
                      fromStyle === "headingOnImage" ||
                      fromStyle === "parchment"
                        ? fromStyle
                        : p.contentMode && p.contentMode !== "classic"
                          ? p.contentMode
                          : "combination";
                    return {
                      ...p,
                      layoutSource: "canvas",
                      contentMode: mode,
                      formatting: nextStyle,
                      pageNumberPosition:
                        nextStyle.pageNumberPosition ??
                        nextStyle.customCanvas?.pageNumberPosition ??
                        "bottom",
                      showPageNumber:
                        nextStyle.showPageNumber ??
                        nextStyle.customCanvas?.showPageNumber ??
                        true,
                    };
                  });
                  markDirty();
                }}
                onClear={() => {
                  setInnerCover((p) => ({
                    ...p,
                    pageText: "",
                    formatting: {},
                    contentMode: "classic",
                  }));
                  markDirty();
                }}
              />
            )}
          </div>
          )}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}

        <KalvettuHymnEditors />

        <KalvettuBiographyEditor />

        <KalvettuTributeEditor />

        {/* 6. Photos to upload / include */}
        {showEdit("photos") && (
        <section
          className={`space-y-3 rounded-xl border p-4 transition ${
            isVis("photos")
              ? "border-stone-200 bg-white"
              : "border-stone-200/80 bg-stone-50/80 opacity-80"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-cream-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-maroon-400">
                  <input
                    type="checkbox"
                    checked={isVis("photos")}
                    onChange={(e) => setVis("photos", e.target.checked)}
                    className="accent-maroon-700"
                  />
                  Display in Kalvettu
                </label>
                <h2 className="font-medium text-maroon-900">
                  6. Photos for Kalvettu ({photos.length})
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Upload new photos directly for the book, choose which photos
                appear, or delete unwanted ones.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <FocusEditLinks
                href={`${workspacePath}?edit=photos`}
                largeWorkspace={editFocus === "photos"}
              />
            <button
              type="button"
              onClick={() => setOpenPhotos((v) => !v)}
              className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
            >
              {openPhotos || editFocus === "photos"
                ? "▾ Collapse"
                : "▸ Manage photos"}
            </button>
            </div>
          </div>

          {(openPhotos || editFocus === "photos") && (
          <div className="space-y-3 border-t border-stone-100 pt-3">
            <KalvettuPageNumberControls
              showPageNumber={styleOf("photos").showPageNumber}
              pageNumberPosition={styleOf("photos").pageNumberPosition}
              onChange={({ showPageNumber, pageNumberPosition }) =>
                setStyleOf("photos", {
                  ...styleOf("photos"),
                  showPageNumber,
                  pageNumberPosition,
                })
              }
            />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              placeholder="Optional photo caption…"
              className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-100">
              <span>{uploadingPhoto ? "Uploading…" : "+ Upload photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploadingPhoto}
                onChange={(e) => void handlePhotoUpload(e)}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="photo-mode"
                checked={photoMode === "all"}
                onChange={() => {
                  setPhotoMode("all");
                  markDirty();
                }}
              />
              All photos ({photos.length})
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="photo-mode"
                checked={photoMode === "selected"}
                onChange={() => {
                  setPhotoMode("selected");
                  markDirty();
                }}
              />
              Selected only ({selectedPhotoIds.length})
            </label>
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((photo) => {
                const included =
                  photoMode === "all" ||
                  selectedPhotoIds.includes(photo.mediaId);
                return (
                  <div
                    key={photo.mediaId}
                    className={`overflow-hidden rounded-lg border p-2 ${
                      included
                        ? "border-maroon-300 bg-maroon-50/20"
                        : "border-stone-200 bg-stone-50/40 opacity-70"
                    }`}
                  >
                    {photo.fileUrl && (
                      <Image
                        src={photo.fileUrl}
                        alt={photo.caption || "Memorial photo"}
                        width={200}
                        height={160}
                        className="h-28 w-full rounded object-cover"
                        unoptimized
                      />
                    )}
                    {photo.caption && (
                      <p className="mt-1 truncate text-xs text-stone-600">
                        {photo.caption}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {photoMode === "selected" ? (
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-stone-700">
                          <input
                            type="checkbox"
                            checked={selectedPhotoIds.includes(photo.mediaId)}
                            onChange={() => togglePhoto(photo.mediaId)}
                          />
                          Include
                        </label>
                      ) : (
                        <span className="text-[11px] text-stone-400">
                          Included
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeletePhoto(photo.mediaId)}
                        className="text-xs text-red-600 underline hover:text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
          )}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}

        {/* 7. Gratitude: 7.1 Tamil & 7.2 English */}
        {showEdit("nanriNavilalTamil") && (
        <div className="space-y-0">
        {renderTextSection("nanriNavilalTamil", {
          title: "7.1 நன்றி நவிலல் (Tamil)",
          pageHeading: "நன்றி நவிலல்",
          subtitle: "Family gratitude note in Tamil.",
          placeholder: "எமது குடும்பத்தின் துயரத்தில் பங்குகொண்ட அனைவருக்கும் மனமார்ந்த நன்றி…",
          value: nanriNavilalTamil,
          setValue: setNanriNavilalTamil,
          lang: "ta",
          rows: 5,
        })}
        {renderSectionExtraPages("nanriNavilalTamil", "நன்றி நவிலல்", "ta")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {showEdit("acknowledgementsEnglish") && (
        <div className="space-y-0">
        {renderTextSection("acknowledgementsEnglish", {
          title: "7.2 Acknowledgements (English)",
          pageHeading: "Acknowledgements",
          subtitle: "Family gratitude note in English.",
          placeholder: "We sincerely thank all family, relatives, and friends who stood with us…",
          value: acknowledgementsEnglish,
          setValue: setAcknowledgementsEnglish,
          lang: "en",
          rows: 5,
        })}
        {renderSectionExtraPages(
          "acknowledgementsEnglish",
          "Acknowledgements",
          "en"
        )}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {/* 8. Oorchirappu */}
        {showEdit("oorchirappu") && (
        <div className="space-y-0">
        {renderTextSection("oorchirappu", {
          title: "8. ஊர்ச்சிறப்பு (Oorchirappu)",
          pageHeading: "ஊர்ச்சிறப்பு",
          subtitle: "Heritage, village / hometown story, and community roots.",
          placeholder: "Write about the ancestral village / ஊர்ச்சிறப்பு…",
          value: oorchirappu,
          setValue: setOorchirappu,
          lang: "ta",
          rows: 5,
        })}
        {renderSectionExtraPages("oorchirappu", "ஊர்ச்சிறப்பு", "ta")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {/* Optional Mudivurai + 9. Vamsavali / Family Tree */}
        {showEdit("mudivurai") && (
        <div className="space-y-0">
        {renderTextSection("mudivurai", {
          title: "முடிவுரை (Mudivurai — optional)",
          pageHeading: "முடிவுரை",
          subtitle: "Closing note before the Family Tree.",
          placeholder: "Write or paste the முடிவுரை closing note…",
          value: mudivurai,
          setValue: setMudivurai,
          lang: "ta",
          rows: 4,
        })}
        {renderSectionExtraPages("mudivurai", "முடிவுரை", "ta")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {showEdit("family") && (
        <section
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 transition ${
            isVis("family")
              ? "border-stone-200 bg-white"
              : "border-stone-200/80 bg-stone-50/80 opacity-80"
          }`}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-cream-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 hover:border-maroon-400">
                <input
                  type="checkbox"
                  checked={isVis("family")}
                  onChange={(e) => setVis("family", e.target.checked)}
                  className="accent-maroon-700"
                />
                Display in Kalvettu
              </label>
              <h2 className="font-medium text-maroon-900">
                9. வம்சாவளி / Family Tree
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              Automatically included from the Family Tree tab.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <FocusEditLinks
              href={`${workspacePath}?edit=family`}
              largeWorkspace={editFocus === "family"}
            />
            <Link
              href={`/dashboard/memorials/${id}/family`}
              className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
            >
              Edit Family Tree →
            </Link>
          </div>
          <div className="w-full">
            <KalvettuPageNumberControls
              showPageNumber={styleOf("family").showPageNumber}
              pageNumberPosition={styleOf("family").pageNumberPosition}
              onChange={({ showPageNumber, pageNumberPosition }) =>
                setStyleOf("family", {
                  ...styleOf("family"),
                  showPageNumber,
                  pageNumberPosition,
                })
              }
            />
          </div>
          <div className="w-full">
            <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
          </div>
        </section>
        )}

        <KalvettuCustomPagesEditor />

        <KalvettuCoverEditor side="back" />
      </div>

      <div className="sticky bottom-3 mt-6 flex flex-col gap-2 rounded-xl border border-stone-200 bg-white/95 p-3 shadow-md backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-stone-500">
          {dirty ? (
            <span className="font-medium text-amber-700">
              You have unsaved changes
            </span>
          ) : (
            "All changes saved"
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !dirty}
          className="rounded-lg bg-maroon-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save Kalvettu"}
        </button>
      </div>

      {memorial && bookQrMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setBookQrMode(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-xl text-maroon-900">
              Share Kalvettu book QR
            </h3>
            <p className="mt-1 text-sm text-stone-600">{memorial.fullName}</p>

            <div className="mt-3 flex justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setBookQrMode("view")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  bookQrMode === "view"
                    ? "border-maroon-600 bg-maroon-700 text-white"
                    : "border-stone-300 bg-white text-stone-700"
                }`}
              >
                View book
              </button>
              <button
                type="button"
                onClick={() => setBookQrMode("print")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  bookQrMode === "print"
                    ? "border-maroon-600 bg-maroon-700 text-white"
                    : "border-stone-300 bg-white text-stone-700"
                }`}
              >
                Print / Save PDF
              </button>
            </div>

            {(() => {
              const origin =
                typeof window !== "undefined" ? window.location.origin : "";
              const path =
                bookQrMode === "print"
                  ? `/memorial/${memorial.slug}?view=book&print=1`
                  : `/memorial/${memorial.slug}?view=book`;
              const url = `${origin}${path}`;
              const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(url)}`;
              return (
                <>
                  <div className="my-4 flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrSrc}
                      alt="Kalvettu book QR code"
                      className="h-64 w-64 rounded-lg border border-stone-200 bg-white p-2"
                    />
                  </div>
                  <p className="break-all text-[11px] text-stone-500">{url}</p>
                  <p className="mt-2 text-xs text-stone-600">
                    {bookQrMode === "print"
                      ? "Opens the book with print options — use the browser’s Print → Save as PDF to download."
                      : "Opens the online page-turn Kalvettu book on any phone or computer."}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(url);
                        setMessage("Book link copied.");
                      }}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                    >
                      Copy link
                    </button>
                    <a
                      href={qrSrc}
                      download={`kalvettu-${memorial.slug}-qr.png`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                    >
                      Download QR image
                    </a>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
                    >
                      Print QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookQrMode(null)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                    >
                      Close
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </DashboardShell>
    </KalvettuDesignerProvider>
  );
}
