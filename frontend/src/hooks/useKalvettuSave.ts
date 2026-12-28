"use client";

import { api } from "@/lib/api";
import {
  combinedBiographyHtml,
  normalizeTributeHtmlForStorage,
} from "@/lib/tribute-html";
import type { Memorial } from "@/lib/types";
import type {
  BookCoverDesign,
  BookPageBackgroundConfig,
  CustomBookPage,
  InnerCoverConfig,
  KalvettuMovableChapterId,
  KalvettuPageFrameId,
  KalvettuSectionId,
  SectionPageStyle,
  ThothiramContinuationPage,
  ThothiramKey,
  ThothiramSectionData,
  TributesBookConfig,
} from "@/lib/kalvettu-book-config";

type TributeMode = "all" | "selected";
type PhotoMode = "all" | "selected";

export type KalvettuSaveDraft = {
  pageBackground: BookPageBackgroundConfig;
  pageFrame: KalvettuPageFrameId;
  visibility: Partial<Record<KalvettuSectionId, boolean>>;
  sectionStyles: Partial<Record<KalvettuSectionId, SectionPageStyle>>;
  sectionExtraPages: Partial<Record<string, ThothiramContinuationPage[]>>;
  customPages: CustomBookPage[];
  frontCover: BookCoverDesign | null;
  backCover: BookCoverDesign;
  innerCover: InnerCoverConfig;
  thothiram: Partial<Record<ThothiramKey, ThothiramSectionData>>;
  tributesBook: TributesBookConfig;
  chapterOrder: KalvettuMovableChapterId[];
  nanriNavilalTamil: string;
  acknowledgementsEnglish: string;
  oorchirappu: string;
  samarpanam: string;
  mudivurai: string;
  tributeMode: TributeMode;
  selectedTributeIds: string[];
  photoMode: PhotoMode;
  selectedPhotoIds: string[];
  biographyHtml: string;
};

export type KalvettuSaveStatus = {
  setMemorial: (memorial: Memorial) => void;
  setSaving: (saving: boolean) => void;
  setError: (error: string | null) => void;
  setMessage: (message: string | null) => void;
  setDirty: (dirty: boolean) => void;
};

export function useKalvettuSave({
  id,
  memorial,
  draft,
  status,
}: {
  id: string;
  memorial: Memorial | null;
  draft: KalvettuSaveDraft;
  status: KalvettuSaveStatus;
}) {
  const {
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
  } = draft;
  const { setMemorial, setSaving, setError, setMessage, setDirty } = status;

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

      const payload: Record<string, unknown> = {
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
      const savedBiography = combinedBiographyHtml(
        latest?.biography ?? memorial?.biography,
        latest?.lifeHistory ?? memorial?.lifeHistory
      );
      if (biographyHtml !== savedBiography) {
        payload.biography = normalizeTributeHtmlForStorage(biographyHtml);
        payload.lifeHistory = "";
      }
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

  return { handleSave };
}
