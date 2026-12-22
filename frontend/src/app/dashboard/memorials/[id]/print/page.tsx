"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanUpgradeBanner } from "@/components/PlanUpgradeBanner";
import { planHasFeature } from "@/lib/plans";
import {
  connectTributePages,
  groupTributesIntoLeaves,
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
  INNER_COVER_CONTENT_MODE_OPTIONS,
  KALVETTU_FONT_OPTIONS,
  KALVETTU_PAGE_FRAME_OPTIONS,
  LEFT_BIRTH_LABEL_OPTIONS,
  RIGHT_PASSING_LABEL_OPTIONS,
  KALVETTU_MOVABLE_CHAPTERS,
  THOTHIRAM_SECTIONS,
  buildDefaultBackCover,
  buildDefaultFrontCover,
  normalizeKalvettuChapterOrder,
  resolveKalvettuFontFamily,
  resolveTributeBookStyle,
  type BookCoverDesign,
  type BookPageBackgroundConfig,
  type CustomBookPage,
  type CustomBookPagePlacement,
  type InnerCoverConfig,
  type InnerCoverContentMode,
  type KalvettuBookConfig,
  type KalvettuFontKey,
  type KalvettuMovableChapterId,
  type KalvettuPageFrameId,
  type KalvettuSectionId,
  type SectionPageStyle,
  type ThothiramContinuationPage,
  type ThothiramKey,
  type ThothiramSectionData,
  type TributeBookPageStyle,
  sectionCanvasShouldRender,
  type TributesBookConfig,
} from "@/lib/kalvettu-book-config";
import { TributeBookStyleEditor } from "@/components/TributeBookStyleEditor";
import {
  THOTHIRAM_HYMN_DEFAULTS,
  buildThothiramSectionFromDefaults,
  mergeEmptyThothiramWithDefaults,
} from "@/lib/kalvettu-hymn-defaults";
import {
  KalvettuCoverDesigner,
  resolveCoverImageSrc,
} from "@/components/KalvettuCoverDesigner";
import { NumberStepper } from "@/components/NumberStepper";
import { SectionSaveBar } from "@/components/SectionSaveBar";
import { HymnLibraryControls } from "@/components/HymnLibraryControls";
import {
  allowsMultiplePoolHymns,
  categoryForThothiramKey,
  poolCategoriesForThothiramKey,
} from "@/lib/hymn-library";
import {
  KalvettuSectionEditor,
  KalvettuSectionPageView,
} from "@/components/KalvettuSectionDesigner";
import { MemorialPortraitGestures } from "@/components/MemorialPortraitGestures";

type TributeMode = "all" | "selected";
type PhotoMode = "all" | "selected";

function sortApproved(tributes: Tribute[]): Tribute[] {
  return orderBookTributes(tributes, "all", null);
}

function FocusEditLinks({
  href,
  largeWorkspace,
}: {
  href: string;
  largeWorkspace?: boolean;
}) {
  if (largeWorkspace) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      <a
        href={href}
        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
      >
        Edit large
      </a>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
      >
        New tab
      </a>
    </div>
  );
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
  const [approved, setApproved] = useState<Tribute[]>([]);
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [allMedia, setAllMedia] = useState<MediaItem[]>([]);

  // Book chapters & structured config
  const [samarpanam, setSamarpanam] = useState("");
  const [biography, setBiography] = useState("");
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
  const [openTributes, setOpenTributes] = useState(false);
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
    setSelectedTributeIds((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function togglePhoto(mediaId: string) {
    markDirty();
    setSelectedPhotoIds((prev) =>
      prev.includes(mediaId)
        ? prev.filter((x) => x !== mediaId)
        : [...prev, mediaId]
    );
  }

  async function uploadKalvettuImage(file: File): Promise<string | null> {
    setError(null);
    setMessage(null);
    try {
      const ext = fileExtension(file.name);
      const contentType =
        (file.type || "").split(";")[0].trim() || "image/jpeg";
      const { mediaId, fileKey, uploadUrl } = await api.media.presign(id, {
        mediaType: "photo",
        contentType,
        fileSize: file.size,
        fileExtension: ext,
      });
      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
      });
      if (!putRes.ok) {
        throw new Error(`Upload failed (HTTP ${putRes.status})`);
      }
      const created = await api.media.confirm(id, {
        mediaId,
        fileKey,
        mediaType: "photo",
        contentType,
        fileExtension: ext,
        caption: `${KALVETTU_ASSET_CAPTION_PREFIX}${file.name.replace(/\.[^.]+$/, "")}`,
        fileSize: file.size,
      });
      const finalId = created.mediaId ?? mediaId;
      try {
        await api.media.approve(id, finalId, true);
      } catch {
        /* already approved or non-fatal */
      }
      const latestMedia = await api.media.list(id).catch(() => allMedia);
      setAllMedia(latestMedia);
      markDirty();
      return `media:${finalId}`;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload image"
      );
      return null;
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    setMessage(null);
    try {
      const ext = fileExtension(file.name);
      const contentType =
        (file.type || "").split(";")[0].trim() || "image/jpeg";
      const { mediaId, fileKey, uploadUrl } = await api.media.presign(id, {
        mediaType: "photo",
        contentType,
        fileSize: file.size,
        fileExtension: ext,
      });
      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
      });
      if (!put.ok) throw new Error("Upload to storage failed");
      const saved = await api.media.confirm(id, {
        mediaId,
        fileKey,
        mediaType: "photo",
        contentType,
        fileSize: file.size,
        fileExtension: ext,
        caption: photoCaption.trim() || undefined,
        privacyLevel: "public",
      });
      const finalId = saved.mediaId || mediaId;
      await api.media.approve(id, finalId, true);
      setPhotoCaption("");
      const media = await api.media
        .list(id)
        .catch(() => api.media.listBook(id).catch(() => [] as MediaItem[]));
      const approvedPhotos = media.filter(
        (item) =>
          item.mediaType === "photo" &&
          item.approved &&
          !isBookCoverPhoto(item, memorial)
      );
      setPhotos(approvedPhotos);
      setSelectedPhotoIds((prev) =>
        prev.includes(finalId) ? prev : [...prev, finalId]
      );
      setMessage("Photo uploaded and added to this Kalvettu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleDeletePhoto(mediaId: string) {
    if (!window.confirm("Delete this photo from the memorial?")) return;
    setError(null);
    try {
      await api.media.remove(id, mediaId);
      setPhotos((prev) => prev.filter((p) => p.mediaId !== mediaId));
      setSelectedPhotoIds((prev) => prev.filter((x) => x !== mediaId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete photo");
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      // Fetch latest memorial first so we preserve Edit Memorial keys (deathNotice, funeralVideos, sectionExpanded, etc.)
      // even if Edit Memorial was saved in another tab or the backend is an older deploy.
      const latest = await api.memorials.get(id).catch(() => memorial);
      const existingBookConfig = (latest?.bookConfig ??
        memorial?.bookConfig ??
        {}) as Record<string, unknown>;
      const nextBookConfig = {
        ...existingBookConfig,
        pageBackground,
        pageFrame,
        visibility,
        sectionStyles,
        sectionExtraPages,
        customPages,
        frontCover: frontCover ?? null,
        backCover,
        innerCover,
        thothiram,
        tributesBook,
        chapterOrder,
        nanriNavilalTamil,
        acknowledgementsEnglish,
        oorchirappu,
      } as unknown as Record<string, unknown>;
      const panchapuranamText = thothiram.panchapuranam?.text ?? "";
      const sivapuranamText = thothiram.thiruvasagamSivapuranam?.text ?? "";

      const payload = {
        bookSamarpanam: samarpanam,
        bookPanchapuranam: panchapuranamText,
        bookSivapuranam: sivapuranamText,
        bookMudivurai: mudivurai,
        bookNanriNavilal: nanriNavilalTamil,
        bookConfig: nextBookConfig,
        bookTributeMode: tributeMode,
        bookTributeIds: selectedTributeIds,
        bookPhotoMode: photoMode,
        bookSelectedPhotoIds: selectedPhotoIds,
      };
      const updated = await api.memorials.update(id, payload);
      setMemorial(updated);

      const chaptersSaved =
        (!samarpanam.trim() || updated.bookSamarpanam === samarpanam) &&
        Boolean(updated.bookConfig);

      if (!chaptersSaved) {
        setError(
          "Kalvettu book design & chapter fields did not save on the server. Restart the local API (or redeploy App Runner) so the new bookConfig field is accepted, then save again."
        );
        setSaving(false);
        return;
      }

      setDirty(false);
      setMessage(
        "Kalvettu book saved. Open the online book to preview or print."
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save Kalvettu");
    } finally {
      setSaving(false);
    }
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
              subtitle="Additional A5 leaf — full-page image, words, or image + words."
              placeholder="Continue content on this page…"
              value={cont.text}
              style={cont.formatting ?? {}}
              visible
              lang={lang}
              bookPageFrame={pageFrame}
              coverTopUrl={coverTopUrl}
              coverBottomUrl={coverBottomUrl}
              media={allMedia}
              onUploadImage={uploadKalvettuImage}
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

  const canDesigner =
    entitlementFeatures.includes("kalvettuBook") ||
    planHasFeature(memorial?.plan, "kalvettuBook");
  const canBookPrint =
    entitlementFeatures.includes("bookPrint") ||
    planHasFeature(memorial?.plan, "bookPrint");
  const canBookQr =
    entitlementFeatures.includes("bookQr") ||
    planHasFeature(memorial?.plan, "bookQr");

  if (memorial && !canDesigner) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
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
          feature="kalvettuBook"
          title="Kalvettu book designer needs a higher plan"
        />
      </div>
    );
  }

  return (
    <div
      className={`mx-auto p-4 sm:p-6 ${
        editFocus ? "max-w-6xl" : "max-w-3xl"
      }`}
    >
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
            : "Design front & back covers (drag images, resize text), customize the portrait & திதி வெண்பா, add தோத்திரப் பாடல்கள் with deity images, tributes, photos, நன்றி நவிலல், ஊர்ச்சிறப்பு, and வம்சாவளி. Use Edit large / New tab on any page for a bigger workspace."
        }
      />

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
                  <div className="flex shrink-0 flex-col gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move ${label} up`}
                      disabled={index === 0}
                      onClick={() => {
                        setChapterOrder((prev) => {
                          if (index <= 0) return prev;
                          const next = [...prev];
                          [next[index - 1], next[index]] = [
                            next[index],
                            next[index - 1],
                          ];
                          return next;
                        });
                        markDirty();
                      }}
                      className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${label} down`}
                      disabled={index === chapterOrder.length - 1}
                      onClick={() => {
                        setChapterOrder((prev) => {
                          if (index >= prev.length - 1) return prev;
                          const next = [...prev];
                          [next[index], next[index + 1]] = [
                            next[index + 1],
                            next[index],
                          ];
                          return next;
                        });
                        markDirty();
                      }}
                      className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </div>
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

        {/* 1. Front Cover Page Designer */}
        {showEdit("frontCover") && memorial && frontCover && (
          <>
          <div className="mb-2 flex justify-end">
            <FocusEditLinks
              href={`${workspacePath}?edit=frontCover`}
              largeWorkspace={editFocus === "frontCover"}
            />
          </div>
          <KalvettuCoverDesigner
            title="1. Front Cover Page Design (முன் அட்டை)"
            subtitle="Default 2-image layout or click Customize design to drag images, resize words, and edit Tamil/English text."
            design={frontCover}
            defaultDesign={buildDefaultFrontCover(memorial)}
            coverTopUrl={coverTopUrl}
            coverBottomUrl={coverBottomUrl}
            media={allMedia}
            onUploadImage={uploadKalvettuImage}
            visible={isVis("frontCover")}
            onToggleVisible={(v) => setVis("frontCover", v)}
            onChange={(next) => {
              setFrontCover(next);
              markDirty();
            }}
          />
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
          </>
        )}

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
        <KalvettuSectionEditor
          title="2. சமர்ப்பணம் (Samarpanam)"
          pageHeading="சமர்ப்பணம்"
          subtitle="Page 2 — family dedication. Full-page image, words, or image + words (Tamil or English)."
          placeholder="Write or paste the சமர்ப்பணம் dedication…"
          value={samarpanam}
          style={styleOf("samarpanam")}
          visible={isVis("samarpanam")}
          lang="ta"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={6}
          editKey="samarpanam"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "samarpanam"}
          onToggleVisible={(v) => setVis("samarpanam", v)}
          onChangeText={(v) => {
            setSamarpanam(v);
            markDirty();
          }}
          onChangeStyle={(next) => setStyleOf("samarpanam", next)}
          onClear={() => {
            setSamarpanam("");
            setStyleOf("samarpanam", {});
            markDirty();
          }}
        />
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
                Classic framed portrait, or replace the page with a full image,
                words, image + words, or heading on a page picture — same options
                as other Kalvettu sections.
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
            {/* Page 3 content mode — classic portrait or flexible layouts */}
            <div className="space-y-2 rounded-lg border border-maroon-200/70 bg-maroon-50/40 p-3 text-xs">
              <p className="font-medium text-maroon-900">
                How do you want to fill Page 3?
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {INNER_COVER_CONTENT_MODE_OPTIONS.map((mode) => {
                  const selected =
                    (innerCover.contentMode ?? "classic") === mode.value;
                  return (
                    <button
                      key={mode.value}
                      type="button"
                      title={mode.hint}
                      onClick={() => {
                        const nextMode = mode.value as InnerCoverContentMode;
                        setInnerCover((p) => {
                          const next: InnerCoverConfig = {
                            ...p,
                            contentMode: nextMode,
                          };
                          if (nextMode === "classic") {
                            return next;
                          }
                          const baseText =
                            p.pageText?.trim() ||
                            p.thithiVenba?.trim() ||
                            "";
                          const formatting: SectionPageStyle = {
                            ...(p.formatting ?? {}),
                            layoutMode: nextMode,
                            showHeading: nextMode !== "image",
                            headingText:
                              p.formatting?.headingText ??
                              memorial?.fullName ??
                              "நினைவு",
                          };
                          if (nextMode === "headingOnImage") {
                            formatting.imagePosition = "top";
                            formatting.imageHeightPct = 50;
                            formatting.headingOnImage = true;
                            formatting.headingOnImageTopPct =
                              formatting.headingOnImageTopPct ?? 9;
                            formatting.pageTemplateRef = undefined;
                            formatting.deityOverlayRef = undefined;
                          } else if (nextMode === "parchment") {
                            formatting.headingOnImage = false;
                            formatting.imageRef = undefined;
                            formatting.pageTemplateRef =
                              formatting.pageTemplateRef ||
                              "/kalvettu/frames/ornate-parchment-neutral.jpg";
                            formatting.deityOverlayPlacement =
                              formatting.deityOverlayPlacement ?? "belowBanner";
                            formatting.headingOnImageTopPct =
                              formatting.headingOnImageTopPct ?? 10.5;
                          } else if (nextMode === "image") {
                            formatting.imageHeightPct = 100;
                            formatting.imageFit = formatting.imageFit ?? "cover";
                            formatting.showHeading = false;
                            formatting.headingOnImage = false;
                            formatting.pageTemplateRef = undefined;
                            formatting.deityOverlayRef = undefined;
                          } else if (nextMode === "text") {
                            formatting.imageRef = undefined;
                            formatting.headingOnImage = false;
                            formatting.pageTemplateRef = undefined;
                            formatting.deityOverlayRef = undefined;
                          } else {
                            formatting.headingOnImage = false;
                            formatting.pageTemplateRef = undefined;
                            formatting.deityOverlayRef = undefined;
                            if ((formatting.imageHeightPct ?? 0) >= 90) {
                              formatting.imageHeightPct = 28;
                            }
                          }
                          return {
                            ...next,
                            pageText: baseText,
                            formatting,
                          };
                        });
                        markDirty();
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-left transition ${
                        selected
                          ? "border-maroon-600 bg-white text-maroon-950 shadow-sm ring-1 ring-maroon-600/30"
                          : "border-stone-200 bg-white/80 text-stone-700 hover:border-maroon-300"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                            selected
                              ? "bg-maroon-700 text-white"
                              : "bg-stone-200 text-stone-600"
                          }`}
                        >
                          {mode.step}
                        </span>
                        <span className="font-medium">{mode.label}</span>
                      </span>
                      <span className="mt-1 block text-[11px] leading-snug text-stone-500">
                        {mode.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(innerCover.contentMode ?? "classic") !== "classic" ||
            sectionCanvasShouldRender(innerCover.formatting) ? (
              <KalvettuSectionEditor
                title="Page 3 — custom layout"
                pageHeading={
                  innerCover.formatting?.headingText ??
                  memorial?.fullName ??
                  "நினைவு"
                }
                subtitle="Upload a full-page image, write words, or combine image + திதி வெண்பா."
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
                bookPageFrame={pageFrame}
                coverTopUrl={coverTopUrl}
                coverBottomUrl={coverBottomUrl}
                media={allMedia}
                onUploadImage={uploadKalvettuImage}
                rows={5}
                startExpanded
                hideChrome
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
                      contentMode: mode,
                      formatting: nextStyle,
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
            ) : (
          <div className="grid gap-4 md:grid-cols-[1fr_240px]">
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-stone-700">Photo shape</span>
                  <select
                    value={innerCover.shape ?? "oval"}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        shape: e.target.value as InnerCoverConfig["shape"],
                      }));
                      markDirty();
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="circle">Circle (வட்டம்)</option>
                    <option value="oval">Oval (நீள்வட்டம்)</option>
                    <option value="square">Square (சதுரம்)</option>
                    <option value="rectangle">Rectangle (செவ்வகம்)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-stone-700">Frame style</span>
                  <select
                    value={innerCover.frameStyle ?? "ornate"}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        frameStyle: e.target
                          .value as InnerCoverConfig["frameStyle"],
                      }));
                      markDirty();
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="ornate">Ornate Gold</option>
                    <option value="medium">Classic</option>
                    <option value="plain">Minimal</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-stone-700">
                    Flower garland
                  </span>
                  <select
                    value={innerCover.garlandStyle ?? "thick"}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        garlandStyle: e.target
                          .value as InnerCoverConfig["garlandStyle"],
                      }));
                      markDirty();
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="thick">Thick Garland</option>
                    <option value="classic">Classic Garland</option>
                    <option value="thin">Thin Garland</option>
                    <option value="none">No Garland</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
                  Photo size
                  <select
                    value={innerCover.photoSize ?? "lg"}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        photoSize: e.target.value as InnerCoverConfig["photoSize"],
                      }));
                      markDirty();
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="sm">Small (~5 cm)</option>
                    <option value="md">Medium (~7 cm)</option>
                    <option value="lg">Large (~9 cm)</option>
                  </select>
                </label>

                <div className="w-[10rem]">
                  <NumberStepper
                    label="Fine-tune size"
                    suffix="%"
                    value={innerCover.photoScalePct ?? 100}
                    min={50}
                    max={130}
                    step={5}
                    onChange={(photoScalePct) => {
                      setInnerCover((p) => ({ ...p, photoScalePct }));
                      markDirty();
                    }}
                  />
                </div>

                <label className="flex items-center gap-2 self-end rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700">
                  <input
                    type="checkbox"
                    checked={innerCover.showSideLamps ?? true}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        showSideLamps: e.target.checked,
                      }));
                      markDirty();
                    }}
                  />
                  Long lamps on sides
                </label>

                <label className="flex items-center gap-2 self-end rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700">
                  <input
                    type="checkbox"
                    checked={Boolean(innerCover.bottomFlowers)}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        bottomFlowers: e.target.checked,
                      }));
                      markDirty();
                    }}
                  />
                  Bunch of flowers at bottom
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2 rounded-lg border border-stone-200 bg-cream-50/50 p-3">
                  <p className="text-xs font-medium text-maroon-900">
                    Left label (Birth)
                  </p>
                  <select
                    value={
                      LEFT_BIRTH_LABEL_OPTIONS.some(
                        (o) => o.value === innerCover.leftLabel
                      )
                        ? innerCover.leftLabel
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setInnerCover((p) => ({
                          ...p,
                          leftLabel: e.target.value,
                        }));
                        markDirty();
                      }
                    }}
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {LEFT_BIRTH_LABEL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                    <option value="__custom__">Custom label…</option>
                  </select>
                  <input
                    type="text"
                    value={innerCover.leftLabel ?? ""}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        leftLabel: e.target.value,
                      }));
                      markDirty();
                    }}
                    placeholder="மண்ணில் / தாயின் மடியில்"
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={innerCover.leftDate ?? ""}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        leftDate: e.target.value,
                      }));
                      markDirty();
                    }}
                    placeholder="Birth date (e.g. 12.04.1942)"
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1 text-xs"
                  />
                </div>

                <div className="space-y-2 rounded-lg border border-stone-200 bg-cream-50/50 p-3">
                  <p className="text-xs font-medium text-maroon-900">
                    Right label (Passing)
                  </p>
                  <select
                    value={
                      RIGHT_PASSING_LABEL_OPTIONS.some(
                        (o) => o.value === innerCover.rightLabel
                      )
                        ? innerCover.rightLabel
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setInnerCover((p) => ({
                          ...p,
                          rightLabel: e.target.value,
                        }));
                        markDirty();
                      }
                    }}
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {RIGHT_PASSING_LABEL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                    <option value="__custom__">Custom label…</option>
                  </select>
                  <input
                    type="text"
                    value={innerCover.rightLabel ?? ""}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        rightLabel: e.target.value,
                      }));
                      markDirty();
                    }}
                    placeholder="விண்ணில் / இறைவன் மடியில்"
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={innerCover.rightDate ?? ""}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        rightDate: e.target.value,
                      }));
                      markDirty();
                    }}
                    placeholder="Passing date (e.g. 08.11.2025)"
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-stone-700">
                    திதி வெண்பா (Thithi Venba)
                  </label>
                  <select
                    value={innerCover.fontFamily ?? "serif"}
                    onChange={(e) => {
                      setInnerCover((p) => ({
                        ...p,
                        fontFamily: e.target.value as KalvettuFontKey,
                      }));
                      markDirty();
                    }}
                    aria-label="Page 3 font"
                    className="rounded border border-stone-300 bg-white px-2 py-0.5 text-xs text-stone-800"
                  >
                    {(["Default", "Tamil", "English"] as const).map((grp) => (
                      <optgroup key={grp} label={`${grp} fonts`}>
                        {KALVETTU_FONT_OPTIONS.filter(
                          (f) => f.group === grp
                        ).map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={4}
                  value={innerCover.thithiVenba ?? ""}
                  onChange={(e) => {
                    setInnerCover((p) => ({
                      ...p,
                      thithiVenba: e.target.value,
                    }));
                    markDirty();
                  }}
                  placeholder="Write or paste the திதி வெண்பா verse to appear beneath the framed portrait…"
                  className="w-full rounded-lg border border-stone-300 bg-cream-50/40 px-3 py-2 text-sm leading-relaxed text-stone-800 placeholder:text-stone-400 focus:border-maroon-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Live A5 preview of Page 3 */}
            <div className="space-y-1">
              <p className="text-center text-[11px] font-medium text-stone-500">
                Live A5 Page 3 Preview
              </p>
              <div
                className="mx-auto flex aspect-[148/210] max-w-[240px] flex-col items-center justify-between overflow-hidden rounded-lg border border-stone-300 bg-gradient-to-b from-[#fffdf8] to-[#faf5ea] p-2.5 text-center shadow-sm"
                style={{
                  fontFamily: resolveKalvettuFontFamily(innerCover.fontFamily),
                }}
              >
                <div className="flex w-full flex-[3] min-h-0 items-center justify-center overflow-hidden">
                  {memorial?.profilePhotoUrl ? (
                    <div className="flex origin-center scale-[0.42] items-center justify-center gap-3">
                      {(innerCover.showSideLamps ?? true) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src="/memorial/kuthu-vilakku.svg"
                          alt=""
                          className="h-44 w-auto shrink-0 object-contain"
                        />
                      )}
                      <MemorialPortraitGestures
                        photoUrl={memorial.profilePhotoUrl}
                        name={memorial.fullName}
                        care={[]}
                        size={innerCover.photoSize ?? "lg"}
                        scalePct={innerCover.photoScalePct}
                        shape={innerCover.shape ?? "oval"}
                        frameStyle={innerCover.frameStyle ?? "ornate"}
                        garland={(innerCover.garlandStyle ?? "thick") !== "none"}
                        garlandStyle={innerCover.garlandStyle ?? "thick"}
                        bottomFlowers={Boolean(innerCover.bottomFlowers)}
                        gesturePlacement="around"
                        richDecor={memorial.portraitRichDecor}
                      />
                      {(innerCover.showSideLamps ?? true) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src="/memorial/kuthu-vilakku.svg"
                          alt=""
                          className="h-44 w-auto shrink-0 object-contain"
                        />
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] text-stone-400">
                      No profile photo
                    </span>
                  )}
                </div>

                {(innerCover.leftDate || innerCover.rightDate) && (
                  <div className="grid w-full shrink-0 grid-cols-2 gap-1 border-y border-gold-300/70 py-1 text-[9px]">
                    <div>
                      <p className="font-serif font-semibold text-maroon-800" lang="ta">
                        {innerCover.leftLabel || "மண்ணில்"}
                      </p>
                      <p className="text-stone-700">{innerCover.leftDate}</p>
                    </div>
                    <div className="border-l border-gold-300/60">
                      <p className="font-serif font-semibold text-maroon-800" lang="ta">
                        {innerCover.rightLabel || "விண்ணில்"}
                      </p>
                      <p className="text-stone-700">{innerCover.rightDate}</p>
                    </div>
                  </div>
                )}

                <div className="shrink-0 space-y-0.5 pt-1">
                  <p className="font-serif text-[11px] font-semibold text-maroon-800">
                    {memorial?.fullName}
                  </p>
                  {innerCover.thithiVenba?.trim() && (
                    <p
                      className="line-clamp-4 whitespace-pre-wrap font-serif text-[8px] leading-tight text-stone-700"
                      lang="ta"
                    >
                      {innerCover.thithiVenba}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
            )}
          </div>
          )}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}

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
                freely — words, full-frame image, or combination with Tamil /
                English. Add another page next to any hymn. Shared தேவாரம் /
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
            return (
              <div key={sec.key} className="space-y-2">
                <KalvettuSectionEditor
                  title={`${sec.code} ${sec.title} — Page 1`}
                  pageHeading={sec.tamilTitle}
                  subtitle={`${sec.subtitle} Choose default wording, full-page image, words, or image + words.`}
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
                      subtitle="Continue verses — default wording, full-page image, words, or image + words."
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

        {/* 5. Biography & Memories / Tributes */}
        {showEdit("biography") && (
        <div className="space-y-0">
        <KalvettuSectionEditor
          title="5. Biography / Life Story"
          pageHeading="Biography"
          subtitle="Life story — appears before Memories & Tributes. Text is edited on the biography page."
          editKey="biography"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "biography"}
          placeholder="Write the biography…"
          value={biography}
          style={styleOf("biography")}
          visible={isVis("biography")}
          lang="en"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={6}
          readOnlyText
          readOnlyNote="Biography text is edited on the biography page. Here you can toggle visibility in the book, style the page, or add a section image."
          onToggleVisible={(v) => setVis("biography", v)}
          onChangeText={() => {}}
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

        {/* Tributes section */}
        {showEdit("tributes") && (
        <section
          className={`space-y-3 rounded-xl border p-4 transition ${
            isVis("tributes")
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
                    checked={isVis("tributes")}
                    onChange={(e) => setVis("tributes", e.target.checked)}
                    className="accent-maroon-700"
                  />
                  Display in Kalvettu
                </label>
                <h2 className="font-medium text-maroon-900">
                  5. Memories &amp; Tributes ({previewTributes.length} included)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Each tribute starts on its own leaf. Use{" "}
                <span className="font-medium text-stone-700">
                  Same page as…
                </span>{" "}
                to stack 2+ short tributes together. Layout controls set
                background, “from” name, fonts, and columns.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <FocusEditLinks
                href={`${workspacePath}?edit=tributes`}
                largeWorkspace={editFocus === "tributes"}
              />
              <button
                type="button"
                onClick={() => setOpenTributes((v) => !v)}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
              >
                {openTributes || editFocus === "tributes"
                  ? "▾ Collapse"
                  : "▸ Manage tributes"}
              </button>
            </div>
          </div>

          {(openTributes || editFocus === "tributes") && (
          <div className="space-y-3 border-t border-stone-100 pt-3">

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="tribute-mode"
                checked={tributeMode === "all"}
                onChange={() => {
                  setTributeMode("all");
                  markDirty();
                }}
              />
              All approved tributes ({approved.length})
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="tribute-mode"
                checked={tributeMode === "selected"}
                onChange={() => {
                  setTributeMode("selected");
                  markDirty();
                }}
              />
              Selected only ({previewTributes.length})
            </label>
          </div>

          <div className="space-y-1.5 rounded-lg border border-maroon-200/60 bg-maroon-50/30 p-2.5">
            <p className="text-xs font-medium text-maroon-900">
              Defaults for every tribute page
            </p>
            <p className="text-[11px] text-stone-500">
              Applied unless a tribute overrides them. Smaller fonts and more
              columns help keep long messages on one page.
            </p>
            <TributeBookStyleEditor
              value={tributesBook.defaults ?? {}}
              media={allMedia}
              onUploadImage={uploadKalvettuImage}
              tribute={approved[0] ?? null}
              defaultFromName={approved[0]?.name || "Sample tribute"}
              onChange={(next) => {
                setTributesBook((prev) => ({ ...prev, defaults: next }));
                markDirty();
              }}
            />
          </div>

          {tributeMode === "selected" && (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setSelectedTributeIds(approved.map((t) => t.tributeId));
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setSelectedTributeIds([]);
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                >
                  Clear
                </button>
              </div>

              {selectedOrderedTributes.length > 0 && (
                <div className="border-t border-stone-100 pt-3">
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
                    Tribute page order
                  </h3>
                  <ol className="space-y-2">
                    {selectedOrderedTributes.map((t, index) => (
                      <li
                        key={t.tributeId}
                        className="flex items-center gap-2 rounded-lg border border-maroon-100 bg-maroon-50/40 px-3 py-2"
                      >
                        <span className="w-6 shrink-0 text-xs text-stone-400">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-stone-800">
                          {tributesBook.byTributeId?.[t.tributeId]?.fromName ||
                            t.name ||
                            "Anonymous"}
                        </span>
                        <button
                          type="button"
                          aria-label="Move up"
                          disabled={index === 0}
                          onClick={() => moveSelectedTribute(index, -1)}
                          className="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label="Move down"
                          disabled={index === selectedOrderedTributes.length - 1}
                          onClick={() => moveSelectedTribute(index, 1)}
                          className="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                        >
                          ↓
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}

          <ul className="space-y-2">
            {approved.length === 0 && (
              <li className="text-sm text-stone-500">
                No approved tributes yet.
              </li>
            )}
            {approved.map((t) => {
              const checked = selectedTributeIds.includes(t.tributeId);
              const styleOpen = openTributeStyleId === t.tributeId;
              const perStyle: TributeBookPageStyle =
                tributesBook.byTributeId?.[t.tributeId] ?? {};
              const included =
                tributeMode === "all" || checked;
              const partners = sharedPagePartners(
                t.tributeId,
                tributesBook.sharedPages
              );
              const shareWith = partners[0] ?? "";
              const otherIncluded = previewTributes.filter(
                (o) => o.tributeId !== t.tributeId
              );
              return (
                <li
                  key={t.tributeId}
                  className={`rounded-lg border px-3 py-2 ${
                    included
                      ? partners.length
                        ? "border-maroon-200 bg-maroon-50/40"
                        : "border-stone-200 bg-white"
                      : "border-stone-100 bg-stone-50/80 opacity-70"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {tributeMode === "selected" && (
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        onChange={() => toggleTribute(t.tributeId)}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-sm font-medium text-stone-800">
                        {perStyle.fromName || t.name || "Anonymous"}
                        {t.relationship ? (
                          <span className="font-normal text-stone-500">
                            {" "}
                            · {t.relationship}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-stone-400">
                        {formatDate(t.createdAt)}
                        {perStyle.fontSize ? ` · ${perStyle.fontSize}px` : ""}
                        {perStyle.columns && perStyle.columns > 1
                          ? ` · ${perStyle.columns} cols`
                          : ""}
                        {perStyle.backgroundImageRef ? " · bg image" : ""}
                        {partners.length
                          ? ` · shared page (+${partners.length})`
                          : ""}
                      </p>
                      {included && otherIncluded.length > 0 && (
                        <label className="flex max-w-md flex-col gap-0.5">
                          <span className="text-[10px] font-medium text-stone-600">
                            Same page as…
                          </span>
                          <select
                            value={shareWith}
                            onChange={(e) => {
                              const partnerId = e.target.value || null;
                              setTributesBook((prev) => ({
                                ...prev,
                                sharedPages: connectTributePages(
                                  prev.sharedPages,
                                  t.tributeId,
                                  partnerId
                                ),
                              }));
                              markDirty();
                            }}
                            className="h-7 rounded border border-stone-300 bg-white px-1.5 text-xs"
                          >
                            <option value="">Own page (alone)</option>
                            {otherIncluded.map((o) => {
                              const label =
                                tributesBook.byTributeId?.[o.tributeId]
                                  ?.fromName ||
                                o.name ||
                                "Anonymous";
                              return (
                                <option
                                  key={o.tributeId}
                                  value={o.tributeId}
                                >
                                  {label}
                                </option>
                              );
                            })}
                          </select>
                        </label>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenTributeStyleId((id) =>
                          id === t.tributeId ? null : t.tributeId
                        )
                      }
                      className="rounded border border-maroon-400 bg-maroon-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-maroon-800"
                    >
                      {styleOpen ? "Hide layout & view" : "Layout & view page"}
                    </button>
                  </div>
                  {styleOpen && (
                    <div className="mt-2 border-t border-stone-100 pt-2">
                      <TributeBookStyleEditor
                        value={perStyle}
                        baseStyle={tributesBook.defaults}
                        defaultFromName={t.name || undefined}
                        media={allMedia}
                        onUploadImage={uploadKalvettuImage}
                        tribute={t}
                        pageTributes={
                          groupTributesIntoLeaves(
                            previewTributes,
                            tributesBook.sharedPages
                          ).find((leaf) =>
                            leaf.some((x) => x.tributeId === t.tributeId)
                          ) ?? [t]
                        }
                        styleForTribute={(id) =>
                          resolveTributeBookStyle(tributesBook, id)
                        }
                        onChange={(next) => {
                          setTributesBook((prev) => ({
                            ...prev,
                            byTributeId: {
                              ...(prev.byTributeId ?? {}),
                              [t.tributeId]: next,
                            },
                          }));
                          markDirty();
                        }}
                      />
                      {Object.keys(perStyle).length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setTributesBook((prev) => {
                              const nextMap = {
                                ...(prev.byTributeId ?? {}),
                              };
                              delete nextMap[t.tributeId];
                              return { ...prev, byTributeId: nextMap };
                            });
                            markDirty();
                          }}
                          className="mt-1.5 text-[11px] text-red-700 underline hover:text-red-800"
                        >
                          Clear this tribute’s overrides (use defaults)
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          </div>
          )}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}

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
        <KalvettuSectionEditor
          title="7.1 நன்றி நவிலல் (Tamil)"
          pageHeading="நன்றி நவிலல்"
          subtitle="Family gratitude note in Tamil."
          placeholder="எமது குடும்பத்தின் துயரத்தில் பங்குகொண்ட அனைவருக்கும் மனமார்ந்த நன்றி…"
          value={nanriNavilalTamil}
          style={styleOf("nanriNavilalTamil")}
          visible={isVis("nanriNavilalTamil")}
          lang="ta"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={5}
          editKey="nanriNavilalTamil"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "nanriNavilalTamil"}
          onToggleVisible={(v) => setVis("nanriNavilalTamil", v)}
          onChangeText={(v) => {
            setNanriNavilalTamil(v);
            markDirty();
          }}
          onChangeStyle={(next) => setStyleOf("nanriNavilalTamil", next)}
          onClear={() => {
            setNanriNavilalTamil("");
            setStyleOf("nanriNavilalTamil", {});
            markDirty();
          }}
        />
        {renderSectionExtraPages("nanriNavilalTamil", "நன்றி நவிலல்", "ta")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {showEdit("acknowledgementsEnglish") && (
        <div className="space-y-0">
        <KalvettuSectionEditor
          title="7.2 Acknowledgements (English)"
          pageHeading="Acknowledgements"
          subtitle="Family gratitude note in English."
          placeholder="We sincerely thank all family, relatives, and friends who stood with us…"
          value={acknowledgementsEnglish}
          style={styleOf("acknowledgementsEnglish")}
          visible={isVis("acknowledgementsEnglish")}
          lang="en"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={5}
          editKey="acknowledgementsEnglish"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "acknowledgementsEnglish"}
          onToggleVisible={(v) => setVis("acknowledgementsEnglish", v)}
          onChangeText={(v) => {
            setAcknowledgementsEnglish(v);
            markDirty();
          }}
          onChangeStyle={(next) => setStyleOf("acknowledgementsEnglish", next)}
          onClear={() => {
            setAcknowledgementsEnglish("");
            setStyleOf("acknowledgementsEnglish", {});
            markDirty();
          }}
        />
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
        <KalvettuSectionEditor
          title="8. ஊர்ச்சிறப்பு (Oorchirappu)"
          pageHeading="ஊர்ச்சிறப்பு"
          subtitle="Heritage, village / hometown story, and community roots."
          placeholder="Write about the ancestral village / ஊர்ச்சிறப்பு…"
          value={oorchirappu}
          style={styleOf("oorchirappu")}
          visible={isVis("oorchirappu")}
          lang="ta"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={5}
          editKey="oorchirappu"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "oorchirappu"}
          onToggleVisible={(v) => setVis("oorchirappu", v)}
          onChangeText={(v) => {
            setOorchirappu(v);
            markDirty();
          }}
          onChangeStyle={(next) => setStyleOf("oorchirappu", next)}
          onClear={() => {
            setOorchirappu("");
            setStyleOf("oorchirappu", {});
            markDirty();
          }}
        />
        {renderSectionExtraPages("oorchirappu", "ஊர்ச்சிறப்பு", "ta")}
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </div>
        )}

        {/* Optional Mudivurai + 9. Vamsavali / Family Tree */}
        {showEdit("mudivurai") && (
        <div className="space-y-0">
        <KalvettuSectionEditor
          title="முடிவுரை (Mudivurai — optional)"
          pageHeading="முடிவுரை"
          subtitle="Closing note before the Family Tree."
          placeholder="Write or paste the முடிவுரை closing note…"
          value={mudivurai}
          style={styleOf("mudivurai")}
          visible={isVis("mudivurai")}
          lang="ta"
          bookPageFrame={pageFrame}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          rows={4}
          editKey="mudivurai"
          workspacePath={workspacePath}
          largeWorkspace={editFocus === "mudivurai"}
          onToggleVisible={(v) => setVis("mudivurai", v)}
          onChangeText={(v) => {
            setMudivurai(v);
            markDirty();
          }}
          onChangeStyle={(next) => setStyleOf("mudivurai", next)}
          onClear={() => {
            setMudivurai("");
            setStyleOf("mudivurai", {});
            markDirty();
          }}
        />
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
            <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
          </div>
        </section>
        )}

        {/* Custom Pages (images, diagrams, formatted text, freeform A5 canvas) */}
        {(!editFocus || editFocus.startsWith("custom-")) && (
        <section className="space-y-3 rounded-xl border border-gold-300/70 bg-cream-50/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-medium text-maroon-900">
                Custom Pages ({customPages.length}) — Images, Diagrams &amp; Freeform Layouts
              </h2>
              <p className="text-xs text-stone-500">
                Add any extra A5 page — insert uploaded images or diagrams,
                format text, or design freely on the A5 canvas. Use Place to put
                it at the beginning (after front cover), near the end (before
                back cover), or between chapters. Use ↑ Earlier / ↓ Later to
                reorder pages that share the same place.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const nextNum = customPages.length + 1;
                  const newPage: CustomBookPage = {
                    id: `custom-${Date.now()}`,
                    title: `Custom Page ${nextNum}`,
                    visible: true,
                    placement: "before-back-cover",
                    text: "",
                    style: {},
                  };
                  setCustomPages((prev) => [...prev, newPage]);
                  setOpenCustomPages(true);
                  markDirty();
                }}
                className="rounded-lg bg-maroon-700 px-3 py-1 text-xs font-medium text-white hover:bg-maroon-800"
              >
                + Add custom page
              </button>
              <button
                type="button"
                onClick={() => setOpenCustomPages((v) => !v)}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
              >
                {openCustomPages ? "▾ Collapse" : "▸ Expand"}
              </button>
            </div>
          </div>

          {(openCustomPages || editFocus.startsWith("custom-")) &&
          (customPages.length === 0 ? (
            <p className="text-xs text-stone-500">
              No custom pages added yet. Click &ldquo;+ Add custom page&rdquo;
              to create a page with images, diagrams, or formatted text.
            </p>
          ) : (
            <div className="space-y-3">
              {customPages
                .filter(
                  (cp) => !editFocus || editFocus === `custom-${cp.id}`
                )
                .map((cp, idx) => (
                <div key={cp.id} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs">
                    <label className="flex flex-1 min-w-[160px] items-center gap-1.5">
                      <span className="shrink-0 font-medium text-stone-600">
                        Page title:
                      </span>
                      <input
                        type="text"
                        value={cp.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomPages((prev) =>
                            prev.map((p) =>
                              p.id === cp.id ? { ...p, title: val } : p
                            )
                          );
                          markDirty();
                        }}
                        placeholder={`Custom Page ${idx + 1}`}
                        className="w-full rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="shrink-0 font-medium text-stone-600">
                        Place:
                      </span>
                      <select
                        value={cp.placement}
                        onChange={(e) => {
                          const val = e.target
                            .value as CustomBookPagePlacement;
                          setCustomPages((prev) =>
                            prev.map((p) =>
                              p.id === cp.id ? { ...p, placement: val } : p
                            )
                          );
                          markDirty();
                        }}
                        className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                      >
                        {CUSTOM_PAGE_PLACEMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Move custom page earlier in list"
                        disabled={idx === 0}
                        onClick={() => {
                          setCustomPages((prev) => {
                            if (idx <= 0) return prev;
                            const next = [...prev];
                            const tmp = next[idx - 1];
                            next[idx - 1] = next[idx];
                            next[idx] = tmp;
                            return next;
                          });
                          markDirty();
                        }}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs text-stone-700 hover:bg-stone-50 disabled:opacity-30"
                      >
                        ↑ Earlier
                      </button>
                      <button
                        type="button"
                        aria-label="Move custom page later in list"
                        disabled={idx === customPages.length - 1}
                        onClick={() => {
                          setCustomPages((prev) => {
                            if (idx >= prev.length - 1) return prev;
                            const next = [...prev];
                            const tmp = next[idx + 1];
                            next[idx + 1] = next[idx];
                            next[idx] = tmp;
                            return next;
                          });
                          markDirty();
                        }}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs text-stone-700 hover:bg-stone-50 disabled:opacity-30"
                      >
                        ↓ Later
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete custom page ${cp.title || idx + 1}`}
                        onClick={() => {
                          const label = cp.title?.trim() || `Custom Page ${idx + 1}`;
                          if (
                            !window.confirm(
                              `Delete “${label}”? This removes it from the Kalvettu book. Save Kalvettu to keep the change.`
                            )
                          ) {
                            return;
                          }
                          setCustomPages((prev) =>
                            prev.filter((p) => p.id !== cp.id)
                          );
                          markDirty();
                        }}
                        className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <KalvettuSectionEditor
                    title={cp.title || `Custom Page ${idx + 1}`}
                    pageHeading={cp.title || `Custom Page ${idx + 1}`}
                    subtitle="Add text, format font/color, attach an image or diagram, or switch to Freeform A5 Canvas to drag multiple items."
                    placeholder="Write text, captions, or switch to Freeform A5 Canvas to place images & diagrams…"
                    value={cp.text}
                    style={cp.style}
                    visible={cp.visible}
                    lang="ta"
                    bookPageFrame={pageFrame}
                    coverTopUrl={coverTopUrl}
                    coverBottomUrl={coverBottomUrl}
                    media={allMedia}
                    onUploadImage={uploadKalvettuImage}
                    rows={4}
                    editKey={`custom-${cp.id}`}
                    workspacePath={workspacePath}
                    largeWorkspace={editFocus === `custom-${cp.id}`}
                    onToggleVisible={(v) => {
                      setCustomPages((prev) =>
                        prev.map((p) =>
                          p.id === cp.id ? { ...p, visible: v } : p
                        )
                      );
                      markDirty();
                    }}
                    onChangeText={(v) => {
                      setCustomPages((prev) =>
                        prev.map((p) =>
                          p.id === cp.id ? { ...p, text: v } : p
                        )
                      );
                      markDirty();
                    }}
                    onChangeStyle={(nextStyle) => {
                      setCustomPages((prev) =>
                        prev.map((p) =>
                          p.id === cp.id ? { ...p, style: nextStyle } : p
                        )
                      );
                      markDirty();
                    }}
                    onClear={() => {
                      setCustomPages((prev) =>
                        prev.filter((p) => p.id !== cp.id)
                      );
                      markDirty();
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
          <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </section>
        )}

        {/* 10. Back Cover Page — கீதாசாரம் (Keethasaram) */}
        {showEdit("backCover") && (
        <>
        <div className="mb-2 flex justify-end">
          <FocusEditLinks
            href={`${workspacePath}?edit=backCover`}
            largeWorkspace={editFocus === "backCover"}
          />
        </div>
        <KalvettuCoverDesigner
          title="10. Back Cover Page — கீதாசாரம் (Keethasaram)"
          subtitle="Last page / back cover of the Kalvettu book. Pre-filled with கீதாசாரம் — drag, resize, or edit any text and image."
          design={backCover}
          defaultDesign={buildDefaultBackCover()}
          coverTopUrl={coverTopUrl}
          coverBottomUrl={coverBottomUrl}
          media={allMedia}
          onUploadImage={uploadKalvettuImage}
          visible={isVis("backCover")}
          onToggleVisible={(v) => setVis("backCover", v)}
          onChange={(next) => {
            setBackCover(next);
            markDirty();
          }}
        />
        <SectionSaveBar onSave={handleSave} saving={saving} dirty={dirty} />
        </>
        )}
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
    </div>
  );
}
