"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { TributeCard } from "@/components/TributeCard";
import { AutoFitTributeLeaf } from "@/components/AutoFitTributeLeaf";
import { MediaGallery } from "@/components/MediaGallery";
import { MediaAccessGate } from "@/components/MediaAccessGate";
import {
  biographyPlainText,
  combinedBiographyHtml,
} from "@/lib/tribute-html";
import {
  biographyBookPageId,
  biographyLeafLayout,
  isBiographyBookPage,
} from "@/lib/book-biography";
import { KavasamBookLeaf } from "@/components/KavasamBookLeaf";
import {
  collectKavasamHtml,
  collectKavasamImageRef,
  collectKavasamStyle,
  kavasamBookPageId,
} from "@/lib/book-kavasam";
import { BiographyBody } from "@/components/BiographyBody";
import { BiographyBookLeaf } from "@/components/BiographyBookLeaf";
import { calendarYear, formatDate, formatLifeDates } from "@/lib/utils";
import { formatGender } from "@/lib/gender";
import { buildEventWhatsAppShare } from "@/lib/whatsapp";
import type {
  CareGesture,
  FamilyMember,
  MediaItem,
  Memorial,
  MemorialEvent,
  Tribute,
} from "@/lib/types";
import { EventPhotoGallery } from "@/components/EventPhotoGallery";
import { MemorialPortraitGestures } from "@/components/MemorialPortraitGestures";
import { PORTRAIT_LAMP_SRC } from "@/lib/portrait-cover";
import {
  listTributeBookLeaves,
  orderBookTributes,
  tributeLeafRenderStyle,
} from "@/lib/book-tributes";
import {
  THOTHIRAM_SECTIONS,
  buildDefaultBackCover,
  isSectionVisible,
  normalizeKalvettuChapterOrder,
  pageNumberPositionForBookPage,
  showPageNumberForBookPage,
  resolveKalvettuFontFamily,
  resolvePageFrame,
  resolveTributeBookStyle,
  type CustomBookPagePlacement,
  type KalvettuMovableChapterId,
  type KalvettuPageFrameId,
  type KalvettuSectionId,
  type SectionPageStyle,
  type ThothiramContinuationPage,
  sectionCanvasShouldRender,
} from "@/lib/kalvettu-book-config";
import { mergeEmptyThothiramWithDefaults } from "@/lib/kalvettu-hymn-defaults";
import {
  KalvettuCoverCanvas,
  resolveCoverImageSrc,
} from "@/components/KalvettuCoverDesigner";
import { KalvettuSectionPageView } from "@/components/KalvettuSectionDesigner";
import { KalvettuProfileTemplateView } from "@/components/KalvettuProfileTemplate";
import { parseVideoUrl } from "@/lib/video-embed";
import {
  CARE_GESTURE_META,
  CARE_STAT_ORDER,
  countCareGestures,
  totalCareGestures,
} from "@/lib/care-gestures";
import { AutoFitBookText, AutoFitScaleBox } from "@/components/book/AutoFitBook";
import type { BookPage } from "@/components/book/book-page";

export type BuildBookPagesInput = {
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
  mediaLocked: boolean;
  onMediaGranted: (items: MediaItem[]) => void;
  onCareCreated: (entry: CareGesture) => void;
  biographyChunks: string[];
  tributeMeasureTick: number;
  kavasamChunks: string[];
  kavasamHtml: string;
  kavasamStyle: ReturnType<typeof collectKavasamStyle>;
  kavasamImageUrl: string | null | undefined;
};

export function buildBookPages(input: BuildBookPagesInput): BookPage[] {
  const {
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
  } = input;
    const photoMode = memorial.bookPhotoMode ?? "all";
    const selectedPhotoIds = memorial.bookSelectedPhotoIds ?? [];
    const bookPhotos =
      photoMode === "selected"
        ? photos.filter((p) => selectedPhotoIds.includes(p.mediaId))
        : photos;

    const bookTributes = orderBookTributes(
      tributes,
      memorial.bookTributeMode,
      memorial.bookTributeIds
    );

    const hasMedia =
      mediaLocked ||
      bookPhotos.length > 0 ||
      videos.length > 0 ||
      audios.length > 0;

    const coverMode = memorial.bookCoverMode ?? "profile";
    const coverFromGallery =
      coverMode === "media" && memorial.bookCoverMediaId
        ? coverPhotos.find((p) => p.mediaId === memorial.bookCoverMediaId)
            ?.fileUrl
        : null;
    const coverBottomImageUrl =
      coverMode === "media" && memorial.bookCoverBottomMediaId
        ? coverPhotos.find((p) => p.mediaId === memorial.bookCoverBottomMediaId)
            ?.fileUrl ?? null
        : null;
    const coverImageUrl =
      coverMode === "none"
        ? null
        : coverMode === "media"
          ? coverFromGallery || null
          : memorial.profilePhotoUrl || null;

    const honorific =
      memorial.gender === "male"
        ? "Late Mr."
        : memorial.gender === "female"
          ? "Late Mrs."
          : "Late";
    const passingYear = calendarYear(memorial.dateOfPassing);
    const tamilDisplayName = memorial.tamilName?.trim() || memorial.fullName;

    const bookCfg = memorial.bookConfig ?? {};
    const customFrontCover = bookCfg.frontCover?.useCustom
      ? bookCfg.frontCover
      : null;

    const frontCoverPage: BookPage = {
      id: "cover",
      title: "Cover",
      render: () =>
        customFrontCover ? (
          <div className="flex h-full w-full items-center justify-center">
            <KalvettuCoverCanvas
              design={customFrontCover}
              coverTopUrl={coverImageUrl}
              coverBottomUrl={coverBottomImageUrl}
              media={coverPhotos}
            />
          </div>
        ) : (
        <div className="kalvettu-cover flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-cream-50 text-center">
          {/* Top 2/3 of the page: first cover image against its own matched sky shade */}
          <div className="relative flex flex-[4] min-h-0 items-end justify-center overflow-hidden bg-gradient-to-b from-sky-300 via-sky-200 to-sky-100 px-3 pt-4 sm:px-5">
            {coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverImageUrl}
                alt=""
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover object-top blur-2xl saturate-110"
              />
            )}
            {coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverImageUrl}
                alt={memorial.fullName}
                className="relative z-10 h-full w-full object-contain object-bottom drop-shadow-sm"
              />
            ) : (
              <p className="relative z-10 self-center text-xs text-sky-900/70">
                Upload a top cover image in Memorial Edit
              </p>
            )}
          </div>

          {/* Bottom section of the page: matched sand shade from top image's bottom edge */}
          <div className="relative flex flex-[2.2] min-h-0 flex-col items-center justify-between gap-2 overflow-hidden bg-[#efe1c6] px-3 pb-3 pt-2 sm:px-5">
            {coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverImageUrl}
                alt=""
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover object-bottom blur-2xl opacity-75"
              />
            )}
            <div
              className="pointer-events-none absolute inset-0 bg-[#f6ebd4]/55"
              aria-hidden
            />
            {/* Upper area: bottom cover image flanked by 2 tall brass lamps (shrinks to fit, never overlapped) */}
            <div className="relative z-10 flex w-full flex-1 min-h-0 items-center justify-center gap-3 overflow-hidden sm:gap-5">
              {coverBottomImageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={PORTRAIT_LAMP_SRC}
                    alt=""
                    aria-hidden
                    className="h-full max-h-20 w-auto shrink-0 object-contain drop-shadow sm:max-h-24"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverBottomImageUrl}
                    alt=""
                    className="h-full max-h-20 w-auto max-w-[12rem] rounded object-contain shadow-sm sm:max-h-24 sm:max-w-[15rem]"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={PORTRAIT_LAMP_SRC}
                    alt=""
                    aria-hidden
                    className="h-full max-h-20 w-auto shrink-0 object-contain drop-shadow sm:max-h-24"
                  />
                </>
              ) : null}
            </div>

            {/* Lower area: Tamil & English cover typography (auto height, never overflows upward) */}
            <div className="relative z-10 flex shrink-0 flex-col items-center justify-center leading-none">
              <p
                className="font-serif text-xs font-semibold leading-tight text-maroon-900 sm:text-sm"
                lang="ta"
              >
                அமரர் {tamilDisplayName} அவர்கள்
              </p>
              <p
                className="font-serif text-[11px] leading-tight text-stone-700 sm:text-xs"
                lang="ta"
              >
                சிவபதம் அடைந்தமை குறித்த
              </p>
              <h2
                className="font-serif text-lg font-bold leading-tight tracking-wide text-maroon-800 sm:text-2xl"
                lang="ta"
              >
                நினைவு மலர்
              </h2>

              <div className="mt-0.5 leading-tight text-stone-700">
                <p className="text-[9px] uppercase tracking-[0.18em] text-stone-500">
                  In loving memory of
                </p>
                <p className="font-serif text-xs font-semibold leading-tight text-maroon-900 sm:text-sm">
                  {honorific} {memorial.fullName}
                </p>
                {passingYear && (
                  <p className="text-[11px] font-medium leading-tight tracking-widest text-stone-600">
                    {passingYear}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      ),
    };

    const styleOfSection = (secId: KalvettuSectionId): SectionPageStyle | undefined =>
      bookCfg.sectionStyles?.[secId];

    const frameFor = (s?: SectionPageStyle | null) =>
      resolvePageFrame(bookCfg, s);

    const resolvedTitle = (
      fallback: string,
      s?: SectionPageStyle
    ): string => (s?.headingText !== undefined ? s.headingText : fallback);

    const shouldHideHeader = (s?: SectionPageStyle): boolean =>
      Boolean(
        s?.showHeading === false ||
          sectionCanvasShouldRender(s) ||
          s?.layoutMode === "image" ||
          s?.layoutMode === "headingOnImage" ||
          s?.layoutMode === "parchment" ||
          s?.pageTemplateRef ||
          s?.headingOnImage ||
          (s?.headingText !== undefined && !s.headingText.trim())
      );

    const hasCustomStyle = (s?: SectionPageStyle): boolean =>
      Boolean(
        s &&
          (sectionCanvasShouldRender(s) ||
            s.richHtml ||
            s.headingText !== undefined ||
            s.showHeading === false ||
            s.layoutMode ||
            s.pageFrame ||
            s.pageTemplateRef ||
            s.deityOverlayRef ||
            s.imageRef ||
            s.fontFamily ||
            s.fontSize ||
            s.color ||
            s.bold ||
            s.italic ||
            s.align)
      );

    const samarpanamStyle = styleOfSection("samarpanam");
    const samarpanamPage: BookPage = {
      id: "samarpanam",
      title: resolvedTitle("சமர்ப்பணம்", samarpanamStyle),
      hideHeader: shouldHideHeader(samarpanamStyle),
      pageFrame: frameFor(samarpanamStyle),
      render: () =>
        hasCustomStyle(samarpanamStyle) ? (
          <KalvettuSectionPageView
            heading="சமர்ப்பணம்"
            text={memorial.bookSamarpanam ?? ""}
            style={samarpanamStyle}
            lang="ta"
            coverTopUrl={coverImageUrl}
            coverBottomUrl={coverBottomImageUrl}
            media={coverPhotos}
            showHeading={false}
          />
        ) : memorial.bookSamarpanam?.trim() ? (
          <AutoFitBookText text={memorial.bookSamarpanam} lang="ta" />
        ) : (
          <div className="mx-auto flex h-full max-w-md flex-col justify-center px-1 text-center">
            <p className="text-center italic text-stone-600">
              Dedicated in loving memory of {memorial.fullName}.
            </p>
            <div className="pt-4 text-right text-xs text-stone-600">
              <p lang="ta">இவ்வண்ணம்,</p>
              <p className="font-medium text-maroon-800" lang="ta">
                குடும்பத்தினர்
              </p>
            </div>
          </div>
        ),
    };

    const innerCfg = bookCfg.innerCover ?? {};
    const innerContentMode = innerCfg.contentMode ?? "classic";
    const innerShape = innerCfg.shape ?? memorial.portraitShape;
    const innerFrameStyle = innerCfg.frameStyle ?? memorial.portraitFrameStyle;
    const innerGarlandStyle =
      innerCfg.garlandStyle ??
      (memorial.portraitGarlandStyle &&
      memorial.portraitGarlandStyle !== "none"
        ? memorial.portraitGarlandStyle
        : "thick");
    const showInnerLamps = innerCfg.showSideLamps ?? true;
    const leftBirthLabel = innerCfg.leftLabel ?? "மண்ணில்";
    const leftBirthDate =
      innerCfg.leftDate ??
      (memorial.dateOfBirth ? formatDate(memorial.dateOfBirth) : "");
    const rightPassLabel = innerCfg.rightLabel ?? "விண்ணில்";
    const rightPassDate =
      innerCfg.rightDate ??
      (memorial.dateOfPassing ? formatDate(memorial.dateOfPassing) : "");
    const thithiVenba = innerCfg.thithiVenba?.trim() ?? "";
    const innerPageText =
      innerCfg.pageText?.trim() || thithiVenba || "";
    const innerCanvasActive = sectionCanvasShouldRender(innerCfg.formatting);
    const innerFlexStyle: SectionPageStyle | undefined =
      innerContentMode !== "classic" || innerCanvasActive
        ? {
            ...(innerCfg.formatting ?? {}),
            layoutMode:
              innerContentMode !== "classic"
                ? innerContentMode
                : (innerCfg.formatting?.layoutMode ?? "combination"),
          }
        : undefined;

    const innerCoverPage: BookPage =
      innerCfg.layoutSource === "template"
        ? {
            id: "memorial-cover",
            title: "Memorial Cover",
            hideHeader: true,
            render: () => (
              <KalvettuProfileTemplateView
                memorial={memorial}
                media={coverPhotos}
                innerCover={innerCfg}
                dates={{
                  birth: memorial.dateOfBirth
                    ? formatDate(memorial.dateOfBirth)
                    : "",
                  passing: memorial.dateOfPassing
                    ? formatDate(memorial.dateOfPassing)
                    : "",
                }}
              />
            ),
          }
        : innerFlexStyle
        ? {
            id: "memorial-cover",
            title: resolvedTitle(
              innerFlexStyle.headingText?.trim() ||
                memorial.fullName ||
                "நினைவு",
              innerFlexStyle
            ),
            hideHeader: shouldHideHeader(innerFlexStyle),
            pageFrame: frameFor(innerFlexStyle),
            render: () => (
              <KalvettuSectionPageView
                heading={
                  innerFlexStyle.headingText?.trim() ||
                  memorial.fullName ||
                  "நினைவு"
                }
                text={innerPageText}
                style={innerFlexStyle}
                lang="ta"
                coverTopUrl={coverImageUrl}
                coverBottomUrl={coverBottomImageUrl}
                media={coverPhotos}
                showHeading={false}
                preserveArtworkAspect
              />
            ),
          }
        : {
            id: "memorial-cover",
            title: "Memorial Cover",
            render: () => (
              <div
                className="kalvettu-cover flex h-full flex-col items-center justify-between gap-1.5 py-1 text-center"
                style={
                  innerCfg.fontFamily
                    ? {
                        fontFamily: resolveKalvettuFontFamily(
                          innerCfg.fontFamily
                        ),
                      }
                    : undefined
                }
              >
                {/* Portrait with garlands & optional side brass lamps */}
                {memorial.profilePhotoUrl && (
                  <div className="w-full flex-[3] min-h-0">
                    <AutoFitScaleBox>
                      <div className="flex items-center justify-center gap-3">
                        {showInnerLamps && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={PORTRAIT_LAMP_SRC}
                            alt=""
                            aria-hidden
                            className="h-44 w-auto shrink-0 object-contain drop-shadow sm:h-52"
                          />
                        )}
                        <MemorialPortraitGestures
                          photoUrl={memorial.profilePhotoUrl}
                          name={memorial.fullName}
                          care={[]}
                          size={innerCfg.photoSize ?? "lg"}
                          scalePct={innerCfg.photoScalePct}
                          shape={innerShape}
                          frameStyle={innerFrameStyle}
                          garland={innerGarlandStyle !== "none"}
                          garlandStyle={innerGarlandStyle}
                          bottomFlowers={Boolean(innerCfg.bottomFlowers)}
                          gesturePlacement="around"
                          richDecor={memorial.portraitRichDecor}
                        />
                        {showInnerLamps && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={PORTRAIT_LAMP_SRC}
                            alt=""
                            aria-hidden
                            className="h-44 w-auto shrink-0 object-contain drop-shadow sm:h-52"
                          />
                        )}
                      </div>
                    </AutoFitScaleBox>
                  </div>
                )}

                {/* Left (மண்ணில்) & Right (விண்ணில்) */}
                {(leftBirthDate || rightPassDate) && (
                  <div className="grid w-full max-w-sm shrink-0 grid-cols-2 gap-2 border-y border-gold-300/70 py-1 text-center">
                    <div>
                      <p
                        className="font-serif text-xs font-semibold text-maroon-800"
                        lang="ta"
                      >
                        {leftBirthLabel}
                      </p>
                      {leftBirthDate && (
                        <p className="text-[11px] font-medium text-stone-700">
                          {leftBirthDate}
                        </p>
                      )}
                    </div>
                    <div className="border-l border-gold-300/60">
                      <p
                        className="font-serif text-xs font-semibold text-maroon-800"
                        lang="ta"
                      >
                        {rightPassLabel}
                      </p>
                      {rightPassDate && (
                        <p className="text-[11px] font-medium text-stone-700">
                          {rightPassDate}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Name & optional திதி வெண்பா */}
                <div className="flex shrink-0 flex-col items-center justify-center space-y-0.5">
                  <h2 className="font-serif text-lg font-semibold text-maroon-800 sm:text-xl">
                    {memorial.fullName}
                  </h2>
                  {memorial.tamilName && (
                    <p className="text-xs text-stone-700 sm:text-sm" lang="ta">
                      {memorial.tamilName}
                    </p>
                  )}
                  {thithiVenba ? (
                    <p
                      className="mt-1 max-w-sm whitespace-pre-wrap font-serif text-[11px] leading-snug text-stone-700 sm:text-xs"
                      lang="ta"
                    >
                      {thithiVenba}
                    </p>
                  ) : (
                    memorial.village && (
                      <p className="text-xs text-stone-500">
                        {memorial.village}
                      </p>
                    )
                  )}
                </div>
              </div>
            ),
          };

    const pushCustomPages = (placement: CustomBookPagePlacement) => {
      const list = (bookCfg.customPages ?? []).filter(
        (cp) =>
          cp.visible !== false &&
          cp.placement === placement &&
          (cp.text.trim() ||
            cp.style?.imageRef ||
            sectionCanvasShouldRender(cp.style))
      );
      for (const cp of list) {
        result.push({
          id: `custom-${cp.id}`,
          title: resolvedTitle(cp.title || "Custom Page", cp.style),
          hideHeader: shouldHideHeader(cp.style),
          pageFrame: frameFor(cp.style),
          render: () => (
            <KalvettuSectionPageView
              heading={cp.title || "Custom Page"}
              text={cp.text}
              style={cp.style}
              lang="ta"
              coverTopUrl={coverImageUrl}
              coverBottomUrl={coverBottomImageUrl}
              media={coverPhotos}
              showHeading={false}
            />
          ),
        });
      }
    };

    // Page 1: Cover, Page 2: சமர்ப்பணம், Page 3: Memorial person with garlands & திதி வெண்பா.
    const result: BookPage[] = [];

    const pushExtraSectionPages = (
      sectionKey: string,
      defaultHeading: string,
      lang: "ta" | "en"
    ) => {
      const extras = bookCfg.sectionExtraPages?.[sectionKey] ?? [];
      extras.forEach((cont: ThothiramContinuationPage, contIdx: number) => {
        const contStyle: SectionPageStyle = { ...(cont.formatting ?? {}) };
        const contText = cont.text?.trim() ?? "";
        if (
          !contText &&
          !contStyle.imageRef &&
          !sectionCanvasShouldRender(contStyle)
        ) {
          return;
        }
        const contHeading =
          cont.title?.trim() ||
          `${defaultHeading} (தொடர்ச்சி ${contIdx + 2})`;
        result.push({
          id: `extra-${sectionKey}-${cont.id}`,
          title: resolvedTitle(contHeading, contStyle),
          hideHeader: shouldHideHeader(contStyle),
          pageFrame: frameFor(contStyle),
          render: () => (
            <KalvettuSectionPageView
              heading={contHeading}
              text={contText}
              style={contStyle}
              lang={lang}
              coverTopUrl={coverImageUrl}
              coverBottomUrl={coverBottomImageUrl}
              media={coverPhotos}
              showHeading={false}
            />
          ),
        });
      });
    };

    if (isSectionVisible(bookCfg, "frontCover")) result.push(frontCoverPage);
    pushCustomPages("after-front-cover");

    const thothiramCfg = mergeEmptyThothiramWithDefaults(
      bookCfg.thothiram ?? {},
      {
        panchapuranam: memorial.bookPanchapuranam ?? undefined,
        sivapuranam: memorial.bookSivapuranam ?? undefined,
      }
    );

    const pushTributesChapter = () => {
      if (
        !isSectionVisible(bookCfg, "tributes") ||
        bookTributes.length === 0
      ) {
        return;
      }
      const leaves = listTributeBookLeaves(
        bookTributes,
        bookCfg.tributesBook
      );
      leaves.forEach((leaf) => {
        const first = leaf.tributes[0];
        if (!first) return;
        const firstStyle = tributeLeafRenderStyle(
          leaf,
          resolveTributeBookStyle(bookCfg.tributesBook, first.tributeId)
        );
        const bgUrl = firstStyle.backgroundImageRef
          ? resolveCoverImageSrc(firstStyle.backgroundImageRef, {
              media: coverPhotos,
            })
          : null;
        result.push({
          id: leaf.id,
          title: leaf.title,
          hideHeader: Boolean(firstStyle.backgroundImageRef),
          render: () =>
            leaf.shared ? (
              <AutoFitTributeLeaf preferredFontSize={firstStyle.fontSize}>
                <div className="flex h-full flex-col gap-2">
                  {leaf.tributes.map((t, i) => {
                    const tStyle = tributeLeafRenderStyle(
                      leaf,
                      resolveTributeBookStyle(bookCfg.tributesBook, t.tributeId)
                    );
                    return (
                      <div
                        key={t.tributeId}
                        className={
                          i > 0
                            ? "border-t border-stone-300/70 pt-2"
                            : undefined
                        }
                      >
                        <TributeCard
                          tribute={t}
                          bookMode
                          fillLeaf={false}
                          bookStyle={tStyle}
                          backgroundUrl={i === 0 ? bgUrl : null}
                          bookPart={{ part: 1, totalParts: 1 }}
                        />
                      </div>
                    );
                  })}
                </div>
              </AutoFitTributeLeaf>
            ) : (
              <AutoFitTributeLeaf
                preferredFontSize={firstStyle.fontSize}
                imageOnly={Boolean(leaf.imageOnly)}
                fitMedia={Boolean(leaf.fitMedia)}
              >
                <TributeCard
                  tribute={first}
                  bookMode
                  imageOnly={Boolean(leaf.imageOnly)}
                  fitMedia={Boolean(leaf.fitMedia)}
                  bookStyle={firstStyle}
                  backgroundUrl={bgUrl}
                  bookPart={{
                    part: leaf.part,
                    totalParts: leaf.totalParts,
                  }}
                  contentOverride={leaf.content}
                />
              </AutoFitTributeLeaf>
            ),
        });
      });
      pushCustomPages("after-tributes");
    };

    const pushChapter = (chapterId: KalvettuMovableChapterId) => {
      switch (chapterId) {
        case "samarpanam": {
          if (isSectionVisible(bookCfg, "samarpanam")) {
            result.push(samarpanamPage);
            pushExtraSectionPages("samarpanam", "சமர்ப்பணம்", "ta");
          }
          pushCustomPages("after-samarpanam");
          break;
        }
        case "innerCover": {
          if (isSectionVisible(bookCfg, "innerCover")) {
            result.push(innerCoverPage);
          }
          pushCustomPages("after-inner-cover");
          break;
        }
        case "thothiram": {
          for (const sec of THOTHIRAM_SECTIONS) {
            const secId = `thothiram.${sec.key}` as KalvettuSectionId;
            const hymnVisible = isSectionVisible(bookCfg, secId);
            const saved = thothiramCfg[sec.key];
            const text = saved?.text?.trim() ?? "";
            const sectionOverride = styleOfSection(secId);
            const baseFmt = saved?.formatting ?? {};
            const isParchment =
              (sectionOverride?.layoutMode ?? baseFmt.layoutMode) ===
                "parchment" ||
              Boolean(
                sectionOverride?.pageTemplateRef || baseFmt.pageTemplateRef
              );
            const mergedStyle: SectionPageStyle = {
              ...baseFmt,
              ...(sectionOverride ?? {}),
              imageRef: isParchment
                ? sectionOverride?.imageRef ?? baseFmt.imageRef
                : sectionOverride?.imageRef ??
                  baseFmt.imageRef ??
                  saved?.deityImage,
              imagePosition:
                sectionOverride?.imagePosition ??
                baseFmt.imagePosition ??
                saved?.imagePosition ??
                "top",
              deityOverlayRef:
                sectionOverride?.deityOverlayRef ??
                baseFmt.deityOverlayRef ??
                (isParchment ? saved?.deityImage : undefined),
            };
            const hasHymnContent = Boolean(
              text ||
                mergedStyle.imageRef ||
                mergedStyle.pageTemplateRef ||
                mergedStyle.deityOverlayRef ||
                sectionCanvasShouldRender(mergedStyle)
            );

            if (hymnVisible && sec.key === "skanthaSashtiKavasam") {
              const chunks =
                kavasamChunks.length > 0 ? kavasamChunks : [kavasamHtml];
              chunks.forEach((chunk, chunkIdx) => {
                result.push({
                  id: kavasamBookPageId(chunkIdx),
                  title:
                    chunkIdx === 0
                      ? sec.tamilTitle
                      : `${sec.tamilTitle} (${chunkIdx + 1})`,
                  hideHeader: true,
                  pageFrame: frameFor(mergedStyle),
                  render: () => (
                    <KavasamBookLeaf
                      text={chunk}
                      imageUrl={kavasamImageUrl}
                      style={kavasamStyle}
                    />
                  ),
                });
              });
              pushCustomPages(`after-thothiram.${sec.key}`);
              continue;
            }

            if (hymnVisible && hasHymnContent) {
              result.push({
                id: `thothiram-${sec.key}`,
                title: resolvedTitle(sec.tamilTitle, mergedStyle),
                hideHeader: shouldHideHeader(mergedStyle),
                pageFrame: frameFor(mergedStyle),
                render: () => (
                  <KalvettuSectionPageView
                    heading={sec.tamilTitle}
                    text={text}
                    style={{ align: "center", ...mergedStyle }}
                    lang="ta"
                    coverTopUrl={coverImageUrl}
                    coverBottomUrl={coverBottomImageUrl}
                    media={coverPhotos}
                    showHeading={false}
                  />
                ),
              });

              const continuations = saved?.continuationPages ?? [];
              continuations.forEach((cont, contIdx) => {
                const contStyle: SectionPageStyle = {
                  ...(cont.formatting ?? {}),
                };
                const contText = cont.text?.trim() ?? "";
                if (
                  !contText &&
                  !contStyle.imageRef &&
                  !sectionCanvasShouldRender(contStyle)
                ) {
                  return;
                }
                const contHeading =
                  cont.title?.trim() ||
                  `${sec.tamilTitle} (தொடர்ச்சி ${contIdx + 2})`;
                result.push({
                  id: `thothiram-${sec.key}-cont-${cont.id}`,
                  title: resolvedTitle(contHeading, contStyle),
                  hideHeader: shouldHideHeader(contStyle),
                  pageFrame: frameFor(contStyle),
                  render: () => (
                    <KalvettuSectionPageView
                      heading={contHeading}
                      text={contText}
                      style={{ align: "center", ...contStyle }}
                      lang="ta"
                      coverTopUrl={coverImageUrl}
                      coverBottomUrl={coverBottomImageUrl}
                      media={coverPhotos}
                      showHeading={false}
                    />
                  ),
                });
              });
            }

            pushCustomPages(`after-thothiram.${sec.key}`);
          }
          pushCustomPages("after-thothiram");
          break;
        }
        case "biography": {
          const bioHtml = memorial.biography?.trim() ?? "";
          const lifeHtml = memorial.lifeHistory?.trim() ?? "";
          const bioCombined = combinedBiographyHtml(bioHtml, lifeHtml).trim();
          const bioText = [
            biographyPlainText(bioHtml),
            biographyPlainText(lifeHtml),
          ]
            .filter(Boolean)
            .join("\n\n");
          const bioStyle = styleOfSection("biography");
          if (
            isSectionVisible(bookCfg, "biography") &&
            (bioText ||
              bioHtml ||
              lifeHtml ||
              bioStyle?.imageRef ||
              sectionCanvasShouldRender(bioStyle))
          ) {
            const chunks =
              biographyChunks.length > 0
                ? biographyChunks
                : [bioCombined || bioText];
            const multiPage = chunks.length > 1;
            const bioLayout = biographyLeafLayout(bioStyle);
            const baseTitle = resolvedTitle("Biography", bioStyle);
            chunks.forEach((chunk, chunkIdx) => {
              const pageTitle =
                chunkIdx === 0 ? baseTitle : `${baseTitle} (${chunkIdx + 1})`;
              const useDesignedLeaf =
                chunkIdx === 0 &&
                !multiPage &&
                hasCustomStyle(bioStyle) &&
                !bioLayout.fromCanvas;
              const useCanvasLayout = bioLayout.fromCanvas;
              result.push({
                id: biographyBookPageId(chunkIdx),
                title: pageTitle,
                hideHeader: useCanvasLayout
                  ? true
                  : useDesignedLeaf
                    ? shouldHideHeader(bioStyle)
                    : false,
                pageFrame: frameFor(bioStyle),
                render: () =>
                  useDesignedLeaf ? (
                    <KalvettuSectionPageView
                      heading="Biography"
                      text={biographyPlainText(chunk) || bioText}
                      style={bioStyle}
                      lang="en"
                      coverTopUrl={coverImageUrl}
                      coverBottomUrl={coverBottomImageUrl}
                      media={coverPhotos}
                      showHeading={false}
                    />
                  ) : useCanvasLayout ? (
                    <BiographyBookLeaf
                      heading={pageTitle}
                      content={chunk}
                      style={bioStyle}
                      showHeading={bioStyle?.showHeading !== false}
                    />
                  ) : (
                    <div className="kalvettu-biography-leaf min-h-0 overflow-hidden">
                      <BiographyBody
                        content={chunk}
                        emptyLabel=""
                      />
                    </div>
                  ),
              });
            });
          }
          if (isSectionVisible(bookCfg, "biography")) {
            pushExtraSectionPages("biography", "Biography", "en");
          }
          pushCustomPages("after-biography");
          break;
        }
        case "tributes": {
          pushTributesChapter();
          break;
        }
        case "photos": {
          if (isSectionVisible(bookCfg, "photos") && hasMedia) {
            result.push({
              id: "media",
              title: "Media",
              render: () =>
                mediaLocked ? (
                  <MediaAccessGate
                    memorialId={memorial.memorialId}
                    family={family}
                    onGranted={onMediaGranted}
                  />
                ) : (
                  <div className="space-y-8">
                    {bookPhotos.length > 0 && (
                      <MediaGallery items={bookPhotos} />
                    )}
                    {videos.length > 0 && <MediaGallery items={videos} />}
                    {audios.length > 0 && <MediaGallery items={audios} />}
                  </div>
                ),
            });
          }
          pushCustomPages("after-photos");
          break;
        }
        case "nanriNavilalTamil": {
          const nanriTamil =
            bookCfg.nanriNavilalTamil?.trim() ||
            memorial.bookNanriNavilal?.trim() ||
            "";
          const nanriStyle = styleOfSection("nanriNavilalTamil");
          if (
            isSectionVisible(bookCfg, "nanriNavilalTamil") &&
            (nanriTamil ||
              nanriStyle?.imageRef ||
              sectionCanvasShouldRender(nanriStyle))
          ) {
            result.push({
              id: "nanri-navilal-ta",
              title: resolvedTitle("நன்றி நவிலல்", nanriStyle),
              hideHeader: shouldHideHeader(nanriStyle),
              pageFrame: frameFor(nanriStyle),
              render: () =>
                hasCustomStyle(nanriStyle) ? (
                  <KalvettuSectionPageView
                    heading="நன்றி நவிலல்"
                    text={nanriTamil}
                    style={nanriStyle}
                    lang="ta"
                    coverTopUrl={coverImageUrl}
                    coverBottomUrl={coverBottomImageUrl}
                    media={coverPhotos}
                    showHeading={false}
                  />
                ) : (
                  <AutoFitBookText text={nanriTamil} lang="ta" />
                ),
            });
          }
          if (isSectionVisible(bookCfg, "nanriNavilalTamil")) {
            pushExtraSectionPages("nanriNavilalTamil", "நன்றி நவிலல்", "ta");
          }
          break;
        }
        case "acknowledgementsEnglish": {
          const ackEnglish = bookCfg.acknowledgementsEnglish?.trim() || "";
          const ackStyle = styleOfSection("acknowledgementsEnglish");
          if (
            isSectionVisible(bookCfg, "acknowledgementsEnglish") &&
            (ackEnglish ||
              ackStyle?.imageRef ||
              sectionCanvasShouldRender(ackStyle))
          ) {
            result.push({
              id: "acknowledgements-en",
              title: resolvedTitle("Acknowledgements", ackStyle),
              hideHeader: shouldHideHeader(ackStyle),
              pageFrame: frameFor(ackStyle),
              render: () =>
                hasCustomStyle(ackStyle) ? (
                  <KalvettuSectionPageView
                    heading="Acknowledgements"
                    text={ackEnglish}
                    style={ackStyle}
                    lang="en"
                    coverTopUrl={coverImageUrl}
                    coverBottomUrl={coverBottomImageUrl}
                    media={coverPhotos}
                    showHeading={false}
                  />
                ) : (
                  <AutoFitBookText text={ackEnglish} lang="en" />
                ),
            });
          }
          if (isSectionVisible(bookCfg, "acknowledgementsEnglish")) {
            pushExtraSectionPages(
              "acknowledgementsEnglish",
              "Acknowledgements",
              "en"
            );
          }
          break;
        }
        case "oorchirappu": {
          const oorchirappuText = bookCfg.oorchirappu?.trim() || "";
          const oorchirappuStyle = styleOfSection("oorchirappu");
          if (
            isSectionVisible(bookCfg, "oorchirappu") &&
            (oorchirappuText ||
              oorchirappuStyle?.imageRef ||
              sectionCanvasShouldRender(oorchirappuStyle))
          ) {
            result.push({
              id: "oorchirappu",
              title: resolvedTitle("ஊர்ச்சிறப்பு", oorchirappuStyle),
              hideHeader: shouldHideHeader(oorchirappuStyle),
              pageFrame: frameFor(oorchirappuStyle),
              render: () => (
                <KalvettuSectionPageView
                  heading="ஊர்ச்சிறப்பு"
                  text={oorchirappuText}
                  style={oorchirappuStyle}
                  lang="ta"
                  coverTopUrl={coverImageUrl}
                  coverBottomUrl={coverBottomImageUrl}
                  media={coverPhotos}
                  showHeading={false}
                />
              ),
            });
          }
          if (isSectionVisible(bookCfg, "oorchirappu")) {
            pushExtraSectionPages("oorchirappu", "ஊர்ச்சிறப்பு", "ta");
          }
          pushCustomPages("after-oorchirappu");
          break;
        }
        case "mudivurai": {
          const mudivuraiText = memorial.bookMudivurai?.trim() || "";
          const mudivuraiStyle = styleOfSection("mudivurai");
          if (
            isSectionVisible(bookCfg, "mudivurai") &&
            (mudivuraiText ||
              mudivuraiStyle?.imageRef ||
              sectionCanvasShouldRender(mudivuraiStyle))
          ) {
            result.push({
              id: "mudivurai",
              title: resolvedTitle("முடிவுரை", mudivuraiStyle),
              hideHeader: shouldHideHeader(mudivuraiStyle),
              pageFrame: frameFor(mudivuraiStyle),
              render: () => (
                <KalvettuSectionPageView
                  heading="முடிவுரை"
                  text={mudivuraiText}
                  style={mudivuraiStyle}
                  lang="ta"
                  coverTopUrl={coverImageUrl}
                  coverBottomUrl={coverBottomImageUrl}
                  media={coverPhotos}
                  showHeading={false}
                />
              ),
            });
          }
          if (isSectionVisible(bookCfg, "mudivurai")) {
            pushExtraSectionPages("mudivurai", "முடிவுரை", "ta");
          }
          break;
        }
        case "family": {
          if (isSectionVisible(bookCfg, "family") && family.length > 0) {
            result.push({
              id: "family",
              title: "வம்சாவளி · Family Tree",
              render: () => (
                <FamilyTreeView
                  memorial={memorial}
                  members={family}
                  showPrintControls={false}
                />
              ),
            });
          }
          break;
        }
        default:
          break;
      }
    };

    for (const chapterId of normalizeKalvettuChapterOrder(
      bookCfg.chapterOrder
    )) {
      pushChapter(chapterId);
    }

    // Back Cover — கீதாசாரம் (Keethasaram)
    pushCustomPages("before-back-cover");
    if (isSectionVisible(bookCfg, "backCover")) {
      const backCoverDesign = bookCfg.backCover ?? buildDefaultBackCover();
      const backCoverTitle =
        backCoverDesign.pageTitle !== undefined
          ? backCoverDesign.pageTitle.trim() || "Back Cover"
          : (backCoverDesign.elements
              .find((e) => e.id === "back-title-ta")
              ?.text?.trim() || "Back Cover");
      result.push({
        id: "back-cover",
        title: backCoverTitle,
        hideHeader: true,
        render: () => (
          <div className="flex h-full w-full items-center justify-center">
            <KalvettuCoverCanvas
              design={backCoverDesign}
              coverTopUrl={coverImageUrl}
              coverBottomUrl={coverBottomImageUrl}
              media={coverPhotos}
            />
          </div>
        ),
      });
    }

    return result;
}
