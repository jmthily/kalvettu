"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AutoFitTributeLeaf,
  TributeViewScaleContext,
} from "@/components/AutoFitTributeLeaf";
import { ViewSizeControls } from "@/components/ViewSizeControls";
import {
  BOOK_VIEW_BASE_SCALE,
  BOOK_VIEW_SCALE_KEY,
  TRIBUTE_FONT_SCALE_KEY,
  tributeItemScaleKey,
  usePersistedScale,
} from "@/lib/view-size";
import { playBookPageTurnSound } from "@/lib/book-page-turn-sound";
import {
  biographyPlainText,
  combinedBiographyHtml,
} from "@/lib/tribute-html";
import { isBiographyBookPage } from "@/lib/book-biography";
import { formatLifeDates } from "@/lib/utils";
import { useBiographyBookChunks } from "@/hooks/useBiographyBookChunks";
import { useKavasamBookChunks } from "@/hooks/useKavasamBookChunks";
import { useBookLeafFit } from "@/hooks/useBookLeafFit";
import { useTributeBookMeasureTick } from "@/hooks/useTributeBookMeasureTick";
import { useBookReadAloud } from "@/hooks/useBookReadAloud";
import { useBookPrint } from "@/hooks/useBookPrint";
import { scalePrintBookPages } from "@/components/book/book-print";
import {
  collectKavasamHtml,
  collectKavasamImageRef,
  collectKavasamStyle,
} from "@/lib/book-kavasam";
import { mergeEmptyThothiramWithDefaults } from "@/lib/kalvettu-hymn-defaults";
import { resolveCoverImageSrc } from "@/components/KalvettuCoverDesigner";
import {
  pageNumberPositionForBookPage,
  showPageNumberForBookPage,
  resolvePageFrame,
} from "@/lib/kalvettu-book-config";
import type {
  CareGesture,
  FamilyMember,
  MediaItem,
  Memorial,
  MemorialEvent,
  Tribute,
} from "@/lib/types";
import { buildBookPages } from "@/components/book/buildBookPages";
import type { BookPage } from "@/components/book/book-page";
import { tributePageIdAlias } from "@/components/book/tribute-page-id";

export function BookMemorial({
  memorial,
  family,
  photos,
  coverPhotos,
  videos,
  audios,
  tributes,
  care,
  events,
  slug,
  openPrintOptions = false,
  canBookPrint = false,
  exportMode = false,
  mediaLocked,
  onMediaGranted,
  onCareCreated,
}: {
  memorial: Memorial;
  family: FamilyMember[];
  photos: MediaItem[];
  coverPhotos: MediaItem[];
  videos: MediaItem[];
  audios: MediaItem[];
  tributes: Tribute[];
  care: CareGesture[];
  events: MemorialEvent[];
  slug: string;
  openPrintOptions?: boolean;
  canBookPrint?: boolean;
  /** Render printable A5 leaves for Create PDF from this Kalvettu. */
  exportMode?: boolean;
  mediaLocked: boolean;
  onMediaGranted: (items: MediaItem[]) => void;
  onCareCreated: (entry: CareGesture) => void;
}) {
  const biographyCombined = combinedBiographyHtml(
    memorial.biography?.trim() ?? "",
    memorial.lifeHistory?.trim() ?? ""
  ).trim();
  const biographyStyle = memorial.bookConfig?.sectionStyles?.biography;
  const biographyHeading =
    biographyStyle?.headingText !== undefined
      ? biographyStyle.headingText
      : "Biography";
  const biographyChunks = useBiographyBookChunks({
    content:
      biographyCombined ||
      biographyPlainText(memorial.biography) ||
      biographyPlainText(memorial.lifeHistory),
    style: biographyStyle,
    heading: biographyHeading,
    showHeading: biographyStyle?.showHeading !== false,
    pageFrame: biographyStyle?.pageFrame ?? memorial.bookConfig?.pageFrame,
  });
  const tributeMeasureTick = useTributeBookMeasureTick();
  const kavasamSection = mergeEmptyThothiramWithDefaults(
    memorial.bookConfig?.thothiram ?? {},
    {
      panchapuranam: memorial.bookPanchapuranam ?? undefined,
      sivapuranam: memorial.bookSivapuranam ?? undefined,
    }
  ).skanthaSashtiKavasam;
  const kavasamHtml = collectKavasamHtml(kavasamSection);
  const kavasamStyleKey = [
    kavasamSection?.formatting?.fontSize ?? "",
    kavasamSection?.formatting?.color ?? "",
    kavasamSection?.formatting?.bold ?? "",
    kavasamSection?.formatting?.italic ?? "",
    kavasamSection?.formatting?.align ?? "",
    kavasamSection?.formatting?.kavasamBoxXPct ?? "",
    kavasamSection?.formatting?.kavasamBoxYPct ?? "",
    kavasamSection?.formatting?.kavasamBoxWidthPct ?? "",
    kavasamSection?.formatting?.kavasamBoxHeightPct ?? "",
    kavasamHtml,
  ].join("|");
  const kavasamStyle = useMemo(
    () => collectKavasamStyle(kavasamSection),
    // Style fields are listed in kavasamStyleKey so a new section object
    // does not rebuild the book pages on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kavasamStyleKey]
  );
  const kavasamImageUrl =
    resolveCoverImageSrc(collectKavasamImageRef(kavasamSection), {
      media: coverPhotos,
    }) ?? collectKavasamImageRef(kavasamSection);
  const kavasamChunks = useKavasamBookChunks(
    kavasamHtml,
    kavasamImageUrl,
    kavasamStyle
  );

  const pages = useMemo<BookPage[]>(
    () =>
      buildBookPages({
        memorial,
        family,
        photos,
        coverPhotos,
        videos,
        audios,
        tributes,
        care,
        events,
        slug,
        mediaLocked,
        onMediaGranted,
        onCareCreated,
        biographyChunks,
        tributeMeasureTick,
        kavasamChunks,
        kavasamHtml,
        kavasamStyle,
        kavasamImageUrl,
      }),
    [
      audios,
      care,
      events,
      family,
      memorial,
      mediaLocked,
      onMediaGranted,
      onCareCreated,
      coverPhotos,
      photos,
      slug,
      tributes,
      videos,
      biographyChunks,
      tributeMeasureTick,
      kavasamChunks,
      kavasamHtml,
      kavasamStyle,
      kavasamImageUrl,
    ]
  );

  const [page, setPage] = useState(0);
  const [turnDir, setTurnDir] = useState<"next" | "prev" | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const bookScrollRef = useRef<HTMLDivElement>(null);
  const printRootRef = useRef<HTMLDivElement>(null);
  const { reading, readAloud, stopReading } = useBookReadAloud({
    page,
    articleRef,
    bookScrollRef,
  });
  const {
    showPrintOptions,
    setShowPrintOptions,
    printSectionIds,
    setPrintSectionIds,
    printPaperSize,
    setPrintPaperSize,
    docxBusy,
    docxError,
    familyPage,
    printPages,
    printIncludesCover,
    familyOnlyPrint,
    printAsPdf,
    printFamilyTreeSeparately,
    printBookWithoutFamily,
    togglePrintSection,
    downloadWordDocx,
    downloadFamilyTreeWord,
  } = useBookPrint({
    pages,
    memorial,
    family,
    photos,
    coverPhotos,
    tributes,
    slug,
    openPrintOptions: canBookPrint && openPrintOptions,
    printRootRef,
    stopReading,
  });
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  useEffect(() => {
    if (!exportMode) return;
    const root = printRootRef.current;
    if (!root) return;
    const timer = window.setTimeout(() => {
      scalePrintBookPages(root);
      root.classList.add("book-print-only--export");
    }, 400);
    return () => window.clearTimeout(timer);
  }, [exportMode, pages.length]);
  const bookLeafStorageKey = `kalvettu:book-leaf:${slug || memorial.memorialId}`;
  const pageIdRef = useRef<string | undefined>(undefined);
  if (pageIdRef.current == null) {
    pageIdRef.current = pages[page]?.id;
    if (typeof window !== "undefined") {
      try {
        pageIdRef.current =
          sessionStorage.getItem(bookLeafStorageKey) || pageIdRef.current;
      } catch {
        /* ignore storage errors */
      }
    }
  }
  const pageIdsKey = pages.map((item) => item.id).join("\n");
  const pageIdsKeyRef = useRef(pageIdsKey);

  const rememberBookPage = (idx: number) => {
    const id = pagesRef.current[idx]?.id;
    if (!id) return;
    pageIdRef.current = id;
    try {
      sessionStorage.setItem(bookLeafStorageKey, id);
    } catch {
      /* ignore storage errors */
    }
  };

  useEffect(() => {
    const idsChanged = pageIdsKeyRef.current !== pageIdsKey;
    pageIdsKeyRef.current = pageIdsKey;
    if (idsChanged) return;
    const currentId = pagesRef.current[page]?.id;
    if (pageIdRef.current && currentId && currentId !== pageIdRef.current) {
      return;
    }
    rememberBookPage(page);
  }, [page, pageIdsKey]);

  useEffect(() => {
    const keepId = pageIdRef.current;
    const nextPages = pagesRef.current;
    if (nextPages.length === 0) return;
    if (keepId) {
      const idx = nextPages.findIndex((item) => item.id === keepId);
      const aliasIdx =
        idx >= 0
          ? idx
          : nextPages.findIndex((item) => tributePageIdAlias(keepId, item.id));
      if (aliasIdx >= 0) {
        const keptId = nextPages[aliasIdx]?.id;
        if (keptId) {
          pageIdRef.current = keptId;
          try {
            sessionStorage.setItem(bookLeafStorageKey, keptId);
          } catch {
            /* ignore storage errors */
          }
        }
        setPage(aliasIdx);
      } else {
        setPage((prev) => {
          const clamped = Math.max(0, Math.min(nextPages.length - 1, prev));
          const fallbackId = nextPages[clamped]?.id;
          if (fallbackId) {
            pageIdRef.current = fallbackId;
            try {
              sessionStorage.setItem(bookLeafStorageKey, fallbackId);
            } catch {
              /* ignore storage errors */
            }
          }
          return clamped;
        });
      }
    } else {
      const firstId = nextPages[0]?.id;
      if (firstId) pageIdRef.current = firstId;
      setPage(0);
    }
    const scroller = bookScrollRef.current;
    if (scroller) scroller.scrollTop = 0;
  }, [pageIdsKey, bookLeafStorageKey]);

  // Track which snapped page is in view while scrolling the book.
  useEffect(() => {
    const scroller = bookScrollRef.current;
    if (!scroller) return;
    const panels = Array.from(
      scroller.querySelectorAll<HTMLElement>("[data-book-page]")
    );
    if (panels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const leafId = (visible.target as HTMLElement).dataset.bookPageId;
        const idx = leafId
          ? pagesRef.current.findIndex((item) => item.id === leafId)
          : Number((visible.target as HTMLElement).dataset.bookPage ?? "0");
        if (!Number.isNaN(idx) && idx >= 0) {
          rememberBookPage(idx);
          setPage(idx);
        }
      },
      { root: scroller, threshold: [0.45, 0.6, 0.75] }
    );
    panels.forEach((panel) => observer.observe(panel));
    return () => observer.disconnect();
  }, [pages, page]);

  const current = pages[page] ?? pages[0];
  const isTributePage = Boolean(current?.id?.startsWith("tribute"));
  const tributePageScaleKey = isTributePage
    ? tributeItemScaleKey(current.id)
    : TRIBUTE_FONT_SCALE_KEY;
  const [tributeFontScale, setTributeFontScale] = usePersistedScale(
    tributePageScaleKey
  );
  const [bookViewScale, setBookViewScale] = usePersistedScale(
    BOOK_VIEW_SCALE_KEY
  );
  const bookLeafScale = bookViewScale * BOOK_VIEW_BASE_SCALE;
  const bookLeafFit = useBookLeafFit(bookScrollRef, bookViewScale);
  function goToBookPage(next: number) {
    const clamped = Math.max(0, Math.min(pages.length - 1, next));
    if (clamped === page) return;
    playBookPageTurnSound();
    setTurnDir(clamped > page ? "next" : "prev");
    rememberBookPage(clamped);
    setPage(clamped);
    window.setTimeout(() => setTurnDir(null), 520);
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        stopReading();
        goToBookPage(page + 1);
      } else if (e.key === "ArrowLeft") {
        stopReading();
        goToBookPage(page - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <TributeViewScaleContext.Provider value={tributeFontScale}>
    <section
      className="mx-auto w-full max-w-4xl"
    >
      <div className={`no-print mb-3 flex flex-col gap-3 text-sm text-stone-600 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between${exportMode ? " hidden" : ""}`}>
        <span className="min-w-0">
          Page {page + 1} of {pages.length}
          <span className="mx-2 text-stone-300">·</span>
          <span className="break-words">{current?.title}</span>
        </span>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <ViewSizeControls
            label="Book"
            scale={bookViewScale}
            min={1}
            max={1.8}
            onChange={setBookViewScale}
          />
          {isTributePage && (
            <ViewSizeControls
              label="Text"
              scale={tributeFontScale}
              onChange={setTributeFontScale}
            />
          )}
          <button
            type="button"
            onClick={() => void readAloud()}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700 hover:bg-white sm:w-auto sm:py-1.5"
          >
            {reading ? "Stop reading" : "Read aloud"}
          </button>
          {canBookPrint ? (
          <button
            type="button"
            onClick={() => setShowPrintOptions((o) => !o)}
            className="w-full rounded-lg border border-maroon-300 px-3 py-2 text-sm text-maroon-800 hover:bg-maroon-50 sm:w-auto sm:py-1.5"
          >
            {showPrintOptions ? "Hide print options" : "Print / Save as PDF"}
          </button>
          ) : null}
        </div>
      </div>

      {canBookPrint && showPrintOptions && !exportMode && (
        <div className="no-print mb-4 rounded-xl border border-maroon-200 bg-maroon-50/40 p-4">
          <p className="text-sm font-medium text-maroon-800">
            Choose sections to print
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Wide family trees often need their own landscape PDF. Use the
            shortcuts below, or uncheck Family and print the rest of the book
            first. Word export is for editing text; use Print → Save as PDF for
            the designed layout.
          </p>
          <div className="mt-3">
            <p className="text-xs font-medium text-maroon-800">Paper size</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPrintPaperSize("a5")}
                aria-pressed={printPaperSize === "a5"}
                className={`rounded-lg border px-3 py-1.5 text-sm ${
                  printPaperSize === "a5"
                    ? "border-maroon-600 bg-maroon-700 text-white"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-white"
                }`}
              >
                A5 (exact leaf)
              </button>
              <button
                type="button"
                onClick={() => setPrintPaperSize("a4")}
                aria-pressed={printPaperSize === "a4"}
                className={`rounded-lg border px-3 py-1.5 text-sm ${
                  printPaperSize === "a4"
                    ? "border-maroon-600 bg-maroon-700 text-white"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-white"
                }`}
              >
                A4 (leaf centered)
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              {printPaperSize === "a5"
                ? "One book page per A5 sheet — choose A5 paper in the print dialog if prompted."
                : "Keeps the A5 leaf size, centered on an A4 sheet for printers without A5 paper."}
            </p>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {pages.map((p) => {
              const checked = printSectionIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePrintSection(p.id)}
                    className="rounded border-stone-300 text-maroon-700 focus:ring-maroon-500"
                  />
                  <span className="min-w-0 break-words">{p.title}</span>
                </label>
              );
            })}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={() => setPrintSectionIds(pages.map((p) => p.id))}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-white"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => setPrintSectionIds([])}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-white"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => void downloadWordDocx()}
              disabled={printSectionIds.length === 0 || docxBusy}
              className="rounded-lg border border-maroon-400 bg-white px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-40"
            >
              {docxBusy
                ? "Preparing Word…"
                : `Download Word (.docx)`}
            </button>
            <button
              type="button"
              onClick={printAsPdf}
              disabled={printSectionIds.length === 0}
              className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-40 sm:ml-auto"
            >
              Print {printSectionIds.length} section
              {printSectionIds.length === 1 ? "" : "s"} (
              {printPaperSize.toUpperCase()})
            </button>
          </div>
          {docxError && (
            <p className="mt-2 text-xs text-red-700">{docxError}</p>
          )}

          {familyPage && (
            <div className="mt-4 border-t border-maroon-100 pt-3">
              <p className="text-sm font-medium text-maroon-800">
                Family tree separately
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Print the visual tree on a landscape PDF, or download a
                grouped family list as Word for editing. In the print dialog,
                choose{" "}
                <span className="font-medium text-stone-700">Landscape</span>{" "}
                if your browser does not switch automatically.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={printFamilyTreeSeparately}
                  className="rounded-lg border border-maroon-400 bg-white px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50"
                >
                  Print family tree only (landscape)
                </button>
                <button
                  type="button"
                  onClick={() => void downloadFamilyTreeWord()}
                  disabled={docxBusy}
                  className="rounded-lg border border-maroon-400 bg-white px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-40"
                >
                  {docxBusy
                    ? "Preparing Word…"
                    : "Download family tree as Word"}
                </button>
                <button
                  type="button"
                  onClick={printBookWithoutFamily}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 hover:bg-white"
                >
                  Print book without family tree
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div
        ref={bookScrollRef}
        className={`book-scroll book-stage no-print${
          bookLeafFit.scroll ? " book-scroll--scroll" : ""
        }${exportMode ? " hidden" : ""}`}
        style={{
          ["--book-view-scale" as string]: String(bookLeafScale),
          ["--book-zoom" as string]: String(bookViewScale),
          height: bookLeafFit.stageHeight
            ? `${bookLeafFit.stageHeight}px`
            : undefined,
        }}
        aria-label="Memorial book pages"
      >
        {current && (() => {
          const pageBg = memorial.bookConfig?.pageBackground;
          const applyPageBg =
            current.id !== "cover" &&
            current.id !== "back-cover" &&
            Boolean(pageBg?.color || pageBg?.imageRef);
          const pageBgSrc =
            applyPageBg && pageBg?.imageRef
              ? resolveCoverImageSrc(pageBg.imageRef, { media: coverPhotos })
              : null;
          return (
          <article
            key={current.id}
            data-book-page={page}
            data-book-page-id={current.id}
            ref={articleRef}
            className={`book-scroll__page${
              current.id === "cover" ||
              current.id === "samarpanam" ||
              current.id === "memorial-cover" ||
              current.id === "nanri-navilal-ta" ||
              current.id === "acknowledgements-en" ||
              current.id === "back-cover"
                ? " book-scroll__page--cover"
                : ""
            }${current.id.startsWith("tribute-") ? " book-scroll__page--tribute" : ""}${
              isBiographyBookPage(current.id)
                ? " book-scroll__page--biography"
                : ""
            }`}
          >
            <div
              className={`book-scroll__sheet kalvettu-sheet relative overflow-hidden kalvettu-page-frame kalvettu-page-frame--${
                current.pageFrame ??
                memorial.bookConfig?.pageFrame ??
                "classic"
              }${turnDir === "next" ? " kalvettu-sheet--turn-next" : ""}${
                turnDir === "prev" ? " kalvettu-sheet--turn-prev" : ""
              }`}
              style={{
                ...(applyPageBg && pageBg?.color
                  ? { backgroundColor: pageBg.color }
                  : {}),
                ...(bookLeafFit.sheetWidth
                  ? {
                      width: `${bookLeafFit.sheetWidth}px`,
                      height: `${bookLeafFit.sheetHeight}px`,
                    }
                  : {}),
              }}
            >
              {pageBgSrc && (
                <img
                  src={pageBgSrc}
                  alt=""
                  aria-hidden
                  className={`pointer-events-none absolute inset-0 z-0 h-full w-full ${
                    pageBg?.imageFit === "contain"
                      ? "object-contain"
                      : "object-cover"
                  }`}
                  style={{ opacity: pageBg?.imageOpacity ?? 0.25 }}
                />
              )}
              {showPageNumberForBookPage(current.id, memorial.bookConfig) &&
                pageNumberPositionForBookPage(
                  current.id,
                  memorial.bookConfig
                ) === "top" && (
                <p className="book-scroll__folio book-scroll__folio--top relative z-10">
                  {String(page + 1).padStart(2, "0")}
                </p>
              )}
              <div className="book-scroll__body relative z-10">
                {current.id !== "cover" &&
                  current.id !== "memorial-cover" &&
                  current.id !== "back-cover" &&
                  !current.hideHeader &&
                  Boolean(current.title.trim()) && (
                    <h2 className="mb-4 text-center font-serif text-xl text-maroon-800 sm:mb-5 sm:text-2xl">
                      {current.title}
                    </h2>
                  )}
                {current.render()}
              </div>
              {showPageNumberForBookPage(current.id, memorial.bookConfig) &&
                pageNumberPositionForBookPage(
                  current.id,
                  memorial.bookConfig
                ) !== "top" && (
                <p className="book-scroll__folio relative z-10">
                  {String(page + 1).padStart(2, "0")}
                </p>
              )}
            </div>
          </article>
          );
        })()}
      </div>

      <div className={`no-print mt-4 flex flex-col gap-2 sm:flex-row sm:justify-between${exportMode ? " hidden" : ""}`}>
        <button
          type="button"
          onClick={() => {
            stopReading();
            goToBookPage(page - 1);
          }}
          disabled={page === 0}
          className="w-full rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 disabled:opacity-40 sm:w-auto"
        >
          ← Turn page
        </button>
        <button
          type="button"
          onClick={() => {
            stopReading();
            goToBookPage(page + 1);
          }}
          disabled={page === pages.length - 1}
          className="w-full rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white disabled:opacity-40 sm:w-auto"
        >
          Turn page →
        </button>
      </div>

      <TributeViewScaleContext.Provider value={1}>
      <div
        ref={printRootRef}
        className={`book-print-only${exportMode ? " book-print-only--export" : ""}`}
        aria-hidden
      >
        {/* Identity once: Cover page already has name/dates/photo — do not repeat a header. */}
        {!familyOnlyPrint && !printIncludesCover && (
          <header className="mb-8 text-center">
            <p className="text-sm uppercase tracking-widest text-stone-500">
              In loving memory
            </p>
            <h1 className="mt-2 font-serif text-3xl text-maroon-800">
              {memorial.fullName}
            </h1>
            {memorial.tamilName && (
              <p className="mt-1 text-lg text-stone-700">{memorial.tamilName}</p>
            )}
            <p className="mt-2 text-stone-600">
              {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
            </p>
          </header>
        )}
        {printPages.map((p) => {
          const pageNumber = pages.findIndex((pg) => pg.id === p.id) + 1;
          const pageBg = memorial.bookConfig?.pageBackground;
          const applyPageBg =
            p.id !== "cover" &&
            p.id !== "back-cover" &&
            Boolean(pageBg?.color || pageBg?.imageRef);
          const pageBgSrc =
            applyPageBg && pageBg?.imageRef
              ? resolveCoverImageSrc(pageBg.imageRef, { media: coverPhotos })
              : null;
          return (
          <article
            key={p.id}
            className={`book-print-page relative overflow-hidden${p.id === "family" ? " book-print-page--family" : ""}`}
            style={
              applyPageBg && pageBg?.color
                ? {
                    backgroundColor: pageBg.color,
                    WebkitPrintColorAdjust: "exact",
                    printColorAdjust: "exact",
                  }
                : undefined
            }
          >
            {pageBgSrc && (
              <img
                src={pageBgSrc}
                alt=""
                aria-hidden
                className={`pointer-events-none absolute inset-0 z-0 h-full w-full ${
                  pageBg?.imageFit === "contain"
                    ? "object-contain"
                    : "object-cover"
                }`}
                style={{ opacity: pageBg?.imageOpacity ?? 0.25 }}
              />
            )}
            <div
              className={`book-print-page__sheet relative z-10 kalvettu-page-frame kalvettu-page-frame--${
                p.pageFrame ?? memorial.bookConfig?.pageFrame ?? "classic"
              }`}
            >
              {showPageNumberForBookPage(p.id, memorial.bookConfig) &&
                pageNumberPositionForBookPage(p.id, memorial.bookConfig) ===
                  "top" && (
                <p className="book-print-page__folio book-print-page__folio--top">
                  {String(pageNumber).padStart(2, "0")}
                </p>
              )}
            <div className="book-print-page__fit">
                {!familyOnlyPrint &&
                  p.id !== "cover" &&
                  p.id !== "memorial-cover" &&
                  p.id !== "back-cover" &&
                  !p.hideHeader &&
                  Boolean(p.title.trim()) && (
                  <h2 className="mb-3 text-center font-serif text-xl text-maroon-800 sm:text-2xl">
                    {p.title}
                  </h2>
                )}
                {p.render()}
              </div>
              {showPageNumberForBookPage(p.id, memorial.bookConfig) &&
                pageNumberPositionForBookPage(p.id, memorial.bookConfig) !==
                  "top" && (
                <p className="book-print-page__folio">
                  {String(pageNumber).padStart(2, "0")}
                </p>
              )}
            </div>
          </article>
          );
        })}
      </div>
      </TributeViewScaleContext.Provider>
    </section>
    </TributeViewScaleContext.Provider>
  );
}
