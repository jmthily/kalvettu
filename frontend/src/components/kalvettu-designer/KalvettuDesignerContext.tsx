"use client";

import {
  createContext,
  useContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { MediaItem, Memorial, Tribute } from "@/lib/types";
import type {
  BookCoverDesign,
  CustomBookPage,
  KalvettuPageFrameId,
  KalvettuSectionId,
  SectionPageStyle,
  ThothiramKey,
  ThothiramSectionData,
  TributesBookConfig,
} from "@/lib/kalvettu-book-config";

type TributeMode = "all" | "selected";

export type KalvettuDesignerBag = {
  id: string;
  editFocus: string;
  workspacePath: string;
  showEdit: (...keys: string[]) => boolean;
  memorial: Memorial | null;
  approved: Tribute[];
  photos: MediaItem[];
  allMedia: MediaItem[];
  samarpanam: string;
  setSamarpanam: Dispatch<SetStateAction<string>>;
  biography: string;
  setBiography: Dispatch<SetStateAction<string>>;
  biographyHtml: string;
  setBiographyHtml: Dispatch<SetStateAction<string>>;
  biographyDesignerPage: number;
  setBiographyDesignerPage: Dispatch<SetStateAction<number>>;
  frontCover: BookCoverDesign | null;
  setFrontCover: Dispatch<SetStateAction<BookCoverDesign | null>>;
  pageFrame: KalvettuPageFrameId;
  backCover: BookCoverDesign;
  setBackCover: Dispatch<SetStateAction<BookCoverDesign>>;
  thothiram: Partial<Record<ThothiramKey, ThothiramSectionData>>;
  setThothiram: Dispatch<
    SetStateAction<Partial<Record<ThothiramKey, ThothiramSectionData>>>
  >;
  customPages: CustomBookPage[];
  setCustomPages: Dispatch<SetStateAction<CustomBookPage[]>>;
  tributeMode: TributeMode;
  setTributeMode: Dispatch<SetStateAction<TributeMode>>;
  selectedTributeIds: string[];
  setSelectedTributeIds: Dispatch<SetStateAction<string[]>>;
  tributesBook: TributesBookConfig;
  setTributesBook: Dispatch<SetStateAction<TributesBookConfig>>;
  openTributeStyleId: string | null;
  setOpenTributeStyleId: Dispatch<SetStateAction<string | null>>;
  tributeLeafIndexSafe: number;
  tributePreviewPart: number;
  tributeBookLeaves: ReturnType<
    typeof import("@/lib/book-tributes").listTributeBookLeaves
  >;
  currentTributeLeaf:
    | ReturnType<typeof import("@/lib/book-tributes").listTributeBookLeaves>[number]
    | undefined;
  previewTributes: Tribute[];
  openTributeDesignerLeaf: (pageIdx: number) => void;
  markDirty: () => void;
  toggleTribute: (tributeId: string) => void;
  moveSelectedTribute: (index: number, direction: -1 | 1) => void;
  uploadKalvettuImage: (file: File) => Promise<string | null>;
  handleSave: () => Promise<void>;
  saving: boolean;
  dirty: boolean;
  openThothiramGroup: boolean;
  setOpenThothiramGroup: Dispatch<SetStateAction<boolean>>;
  openTributes: boolean;
  setOpenTributes: Dispatch<SetStateAction<boolean>>;
  openCustomPages: boolean;
  setOpenCustomPages: Dispatch<SetStateAction<boolean>>;
  selectedOrderedTributes: Tribute[];
  coverTopUrl: string | null;
  coverBottomUrl: string | null;
  isVis: (secId: KalvettuSectionId) => boolean;
  setVis: (secId: KalvettuSectionId, next: boolean) => void;
  styleOf: (secId: KalvettuSectionId) => SectionPageStyle;
  setStyleOf: (secId: KalvettuSectionId, next: SectionPageStyle) => void;
  updateThothiram: (
    key: ThothiramKey,
    patch: Partial<ThothiramSectionData>
  ) => void;
  renderSectionExtraPages: (
    sectionKey: string,
    pageHeading: string,
    lang?: "ta" | "en"
  ) => ReactNode;
  biographyStyle: SectionPageStyle;
  biographyHeading: string;
  biographyBookChunks: string[];
  biographyPageIndex: number;
  biographyCurrentChunk: string;
  biographyCanvasHtml: string;
  biographyCanvasText: string;
  biographyCanvasHeading: string;
  biographyLayout: ReturnType<
    typeof import("@/lib/book-biography").biographyLeafLayout
  >;
  updateBiographyDesignerChunk: (next: string) => void;
};

const KalvettuDesignerContext = createContext<KalvettuDesignerBag | null>(null);

export function KalvettuDesignerProvider({
  value,
  children,
}: {
  value: KalvettuDesignerBag;
  children: ReactNode;
}) {
  return (
    <KalvettuDesignerContext.Provider value={value}>
      {children}
    </KalvettuDesignerContext.Provider>
  );
}

export function useKalvettuDesigner(): KalvettuDesignerBag {
  const value = useContext(KalvettuDesignerContext);
  if (!value) {
    throw new Error("Kalvettu designer context is missing");
  }
  return value;
}
