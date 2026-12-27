"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { api } from "@/lib/api";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { TributeCard } from "@/components/TributeCard";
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
import { MediaGallery } from "@/components/MediaGallery";
import { MediaAccessGate } from "@/components/MediaAccessGate";
import { memorialMediaIsPrivate } from "@/lib/media-access";
import {
  biographyPlainText,
  combinedBiographyHtml,
} from "@/lib/tribute-html";
import {
  biographyBookPageId,
  biographyLeafLayout,
  isBiographyBookPage,
} from "@/lib/book-biography";
import { useBiographyBookChunks } from "@/hooks/useBiographyBookChunks";
import { useKavasamBookChunks } from "@/hooks/useKavasamBookChunks";
import { useBookLeafFit } from "@/hooks/useBookLeafFit";
import { useTributeBookMeasureTick } from "@/hooks/useTributeBookMeasureTick";
import { KavasamBookLeaf } from "@/components/KavasamBookLeaf";
import {
  collectKavasamHtml,
  collectKavasamImageRef,
  collectKavasamStyle,
  kavasamBookPageId,
} from "@/lib/book-kavasam";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
import { SectionTitle } from "@/components/SectionTitle";
import { BiographyBody } from "@/components/BiographyBody";
import { BiographyBookLeaf } from "@/components/BiographyBookLeaf";
import { FormInput, TextAreaInput } from "@/components/FormInput";
import { calendarYear, formatDate, formatLifeDates } from "@/lib/utils";
import { formatGender } from "@/lib/gender";
import { buildEventWhatsAppShare } from "@/lib/whatsapp";
import type {
  CareGesture,
  CareGestureKind,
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
  normalizeSectionExpanded,
  normalizeSectionOrder,
  type MemorialSectionKey,
} from "@/lib/memorial-sections";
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
import { isBookCoverPhoto } from "@/lib/book-cover";
import { parseVideoUrl } from "@/lib/video-embed";
import {
  CARE_GESTURE_META,
  CARE_STAT_ORDER,
  countCareGestures,
  totalCareGestures,
} from "@/lib/care-gestures";
import {
  buildFamilyTreeDocxSection,
  buildKalvettuDocxSections,
  downloadKalvettuDocx,
} from "@/lib/kalvettu-docx-export";

type MemorialViewMode = "classic" | "book";

type BookPage = {
  id: string;
  title: string;
  hideHeader?: boolean;
  /** Ornamental A5 frame for this leaf (defaults to book-wide). */
  pageFrame?: KalvettuPageFrameId;
  /** Factory so screen + print each get their own element tree. */
  render: () => ReactNode;
};

export default function MemorialPublicView({
  slug,
  initialView = "classic",
  openPrintOptions = false,
}: {
  slug: string;
  initialView?: MemorialViewMode;
  /** Open Print / Save as PDF panel when landing in book view (admin Print tab). */
  openPrintOptions?: boolean;
}) {
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(setMemorial)
      .catch(() => setNotFound(true));
  }, [slug]);

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col bg-cream-50">
        <SiteHeader />
        <div className="flex flex-1 items-center justify-center p-12 text-center">
          <div>
            <h1 className="font-serif text-2xl text-maroon-800">Memorial not found</h1>
            <p className="mt-2 text-stone-600">
              This memorial may have been removed or the link is incorrect.
            </p>
            <Link href="/" className="mt-4 inline-block text-maroon-700 underline">
              Back to home
            </Link>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (!memorial) {
    return (
      <div className="flex min-h-screen flex-col bg-cream-50">
        <SiteHeader />
        <p className="flex flex-1 items-center justify-center p-12 text-center text-stone-500">
          Loading memorial…
        </p>
        <SiteFooter />
      </div>
    );
  }

  return (
    <MemorialContent
      memorial={memorial}
      slug={slug}
      initialView={initialView}
      openPrintOptions={openPrintOptions}
    />
  );
}

function MemorialContent({
  memorial,
  slug,
  initialView,
  openPrintOptions,
}: {
  memorial: Memorial;
  slug: string;
  initialView: MemorialViewMode;
  openPrintOptions: boolean;
}) {
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [bookMedia, setBookMedia] = useState<MediaItem[]>([]);
  const [mediaLocked, setMediaLocked] = useState(() =>
    memorialMediaIsPrivate(memorial.mediaVisibility)
  );
  const [care, setCare] = useState<CareGesture[]>([]);
  const [events, setEvents] = useState<MemorialEvent[]>([]);
  const [view, setView] = useState<MemorialViewMode>(initialView);
  const [burstGesture, setBurstGesture] = useState<CareGestureKind | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  // Keep in sync when nav uses ?view=book / classic (searchParams change without remount).
  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  // Scroll to #section after classic view is shown (Next Link often skips hash scroll).
  useEffect(() => {
    if (view !== "classic") return;
    const scrollToHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return;
      if (hash === "biography") {
        window.location.replace(`/memorial/${slug}/biography`);
        return;
      }
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const t = window.setTimeout(scrollToHash, 60);
    window.addEventListener("hashchange", scrollToHash);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [slug, view]);

  useEffect(() => {
    // Care/Events may 404 on older API deploys — don't let that hide family/tributes/media.
    const settled = <T,>(p: Promise<T>, fallback: T) =>
      p.catch(() => fallback);

    const loadMedia = async (): Promise<MediaItem[]> => {
      try {
        const status = await api.media.publicStatus(memorial.memorialId);
        if (status.locked) {
          try {
            const preview = await api.media.listPublic(memorial.memorialId);
            setMediaLocked(false);
            return preview;
          } catch {
            setMediaLocked(true);
            return [];
          }
        }
        setMediaLocked(false);
        return api.media.listPublic(memorial.memorialId);
      } catch {
        // Older API without media privacy: keep the previous public gallery.
        if (memorialMediaIsPrivate(memorial.mediaVisibility)) {
          setMediaLocked(true);
          return [];
        }
        setMediaLocked(false);
        return settled(api.media.listPublic(memorial.memorialId), []);
      }
    };

    Promise.all([
      settled(api.memorials.listPeoplePublic(memorial.memorialId), []),
      settled(api.tributes.listPublic(memorial.memorialId), []),
      loadMedia(),
      settled(api.media.listBook(memorial.memorialId), [] as MediaItem[]),
      settled(api.care.listPublic(memorial.memorialId), []),
      settled(api.events.listPublic(memorial.memorialId), []),
    ]).then(([fam, trib, med, bookItems, careRows, eventRows]) => {
      setFamily(fam);
      setTributes(trib);
      setMedia(med);
      setBookMedia(bookItems);
      setCare(careRows);
      setEvents(eventRows);
    });
  }, [memorial.memorialId, memorial.mediaVisibility]);

  const grantMedia = (items: MediaItem[]) => {
    setMedia(items);
    setMediaLocked(false);
  };

  const allApprovedPhotos = media.filter(
    (m) => m.mediaType === "photo" && m.approved
  );
  const photos = allApprovedPhotos.filter(
    (m) => !isBookCoverPhoto(m, memorial)
  );
  const bookResolvePhotos = (() => {
    const byId = new Map<string, MediaItem>();
    for (const item of bookMedia) {
      if (item.mediaType === "photo" && item.approved) {
        byId.set(item.mediaId, item);
      }
    }
    if (!mediaLocked) {
      for (const item of allApprovedPhotos) byId.set(item.mediaId, item);
    }
    return [...byId.values()];
  })();
  const videos = media.filter((m) => m.mediaType === "video" && m.approved);
  const audios = media.filter((m) => m.mediaType === "audio" && m.approved);

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <div className="no-print">
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      </div>
      <header
        className={`no-print overflow-x-clip px-4 py-10 text-center text-white sm:py-16 ${
          memorial.portraitBackdrop === "black"
            ? "bg-black"
            : "bg-gradient-to-b from-maroon-800 to-maroon-700"
        }`}
        data-portrait-backdrop={
          memorial.portraitBackdrop === "black" ? "black" : "maroon"
        }
      >
        <div className="mb-4 sm:mb-6">
          <MemorialPortraitGestures
            photoUrl={memorial.profilePhotoUrl}
            name={memorial.fullName}
            care={care}
            burstGesture={burstGesture}
            burstNonce={burstKey}
            size={memorial.portraitSize}
            scalePct={memorial.bookConfig?.portraitScalePct}
            shape={memorial.portraitShape}
            frameStyle={memorial.portraitFrameStyle}
            garland={memorial.portraitGarland}
            garlandStyle={memorial.portraitGarlandStyle}
            bottomFlowers={Boolean(memorial.bookConfig?.portraitBottomFlowers)}
            gesturePlacement={memorial.portraitGesturePlacement}
            richDecor={memorial.portraitRichDecor}
          />
        </div>
        <h1 className="font-serif text-2xl font-bold sm:text-4xl">{memorial.fullName}</h1>
        {memorial.tamilName && (
          <p className="mt-2 text-lg text-gold-100 sm:text-xl">{memorial.tamilName}</p>
        )}
        {memorial.knownAs && <p className="mt-1 text-sm text-gold-200 sm:text-base">Known as {memorial.knownAs}</p>}
        {formatGender(memorial.gender) && (
          <p className="mt-1 text-sm text-gold-200">{formatGender(memorial.gender)}</p>
        )}
        <p className="mt-3 text-sm text-gold-100 sm:text-base">
          {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
        </p>
        {memorial.village && <p className="mt-1 text-sm text-gold-200">{memorial.village}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:mt-6">
          <Link
            href={
              view === "classic"
                ? `/memorial/${slug}?view=book`
                : `/memorial/${slug}`
            }
            scroll={false}
            className="inline-block rounded-lg border border-gold-200 bg-maroon-900/20 px-4 py-2.5 text-sm text-white hover:bg-maroon-900/35 sm:px-5"
          >
            {view === "classic" ? "📖 View as book" : "↩ Back to classic view"}
          </Link>
          <Link
            href={`/memorial/${slug}/biography`}
            className="inline-block rounded-lg border border-gold-200 bg-maroon-900/20 px-4 py-2.5 text-sm text-white hover:bg-maroon-900/35 sm:px-5"
          >
            Biography
          </Link>
          {memorial.bookConfig?.deathNotice?.enabled && (
            <Link
              href={`/memorial/${slug}/death-notice`}
              className="inline-block rounded-lg border border-gold-200 bg-maroon-900/20 px-4 py-2.5 text-sm text-white hover:bg-maroon-900/35 sm:px-5"
            >
              Death Notice
            </Link>
          )}
          {(memorial.bookConfig?.funeralVideos?.length ?? 0) > 0 && (
            <a
              href="#service-videos"
              className="inline-block rounded-lg border border-gold-200 bg-maroon-900/20 px-4 py-2.5 text-sm text-white hover:bg-maroon-900/35 sm:px-5"
            >
              {memorial.bookConfig?.funeralVideos?.some((v) => v.kind === "livestream")
                ? "🔴 Live Stream & Videos"
                : "▶ Service Videos"}
            </a>
          )}
        </div>
      </header>

      <RememberedWithLoveStats care={care} />

      <main className="mx-auto w-full min-w-0 max-w-4xl flex-1 overflow-x-hidden px-3 py-6 sm:px-4 sm:py-12">
        {view === "classic" ? (
          <ClassicMemorial
            memorial={memorial}
            family={family}
            photos={photos}
            videos={videos}
            audios={audios}
            tributes={tributes}
            care={care}
            events={events}
            slug={slug}
            mediaLocked={mediaLocked}
            onMediaGranted={grantMedia}
            onCareCreated={(entry) => {
              setCare((prev) => [entry, ...prev]);
              setBurstGesture(entry.gesture);
              setBurstKey((k) => k + 1);
              document
                .getElementById("memorial-portrait")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
        ) : (
          <BookMemorial
            memorial={memorial}
            family={family}
            photos={photos}
            coverPhotos={bookResolvePhotos}
            videos={videos}
            audios={audios}
            tributes={tributes}
            care={care}
            events={events}
            slug={slug}
            openPrintOptions={openPrintOptions}
            mediaLocked={mediaLocked}
            onMediaGranted={grantMedia}
            onCareCreated={(entry) => {
              setCare((prev) => [entry, ...prev]);
              setBurstGesture(entry.gesture);
              setBurstKey((k) => k + 1);
              document
                .getElementById("memorial-portrait")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
        )}
      </main>
      <div className="no-print">
        <SiteFooter />
      </div>
    </div>
  );
}

function biographyExcerpt(text: string, maxChars = 280): string {
  const compact = biographyPlainText(text);
  if (compact.length <= maxChars) return compact;
  return `${compact.slice(0, maxChars).trim()}…`;
}

function BiographyHomePreview({
  slug,
  biography,
  lifeHistory,
}: {
  slug: string;
  biography?: string | null;
  lifeHistory?: string | null;
}) {
  const preview =
    biographyPlainText(biography) || biographyPlainText(lifeHistory);

  return (
    <div>
      {preview ? (
        <p className="break-words text-sm leading-relaxed text-stone-700 sm:text-base">
          {biographyExcerpt(preview)}
        </p>
      ) : (
        <p className="text-sm text-stone-500">
          Biography will appear here when the family adds it.
        </p>
      )}
      <Link
        href={`/memorial/${slug}/biography`}
        className="mt-4 inline-block text-sm font-medium text-maroon-700 underline hover:text-maroon-900"
      >
        Read full biography
      </Link>
    </div>
  );
}

function ClassicMemorial({
  memorial,
  family,
  photos,
  videos,
  audios,
  tributes,
  care,
  events,
  slug,
  mediaLocked,
  onMediaGranted,
  onCareCreated,
}: {
  memorial: Memorial;
  family: FamilyMember[];
  photos: MediaItem[];
  videos: MediaItem[];
  audios: MediaItem[];
  tributes: Tribute[];
  care: CareGesture[];
  events: MemorialEvent[];
  slug: string;
  mediaLocked: boolean;
  onMediaGranted: (items: MediaItem[]) => void;
  onCareCreated: (entry: CareGesture) => void;
}) {
  const sectionOrder = normalizeSectionOrder(memorial.bookSectionOrder);
  const [expanded, setExpanded] = useState<Record<MemorialSectionKey, boolean>>(
    () => normalizeSectionExpanded(memorial.bookConfig?.sectionExpanded)
  );
  useEffect(() => {
    setExpanded(normalizeSectionExpanded(memorial.bookConfig?.sectionExpanded));
  }, [memorial.bookConfig?.sectionExpanded]);

  useEffect(() => {
    const hashToKey: Record<string, MemorialSectionKey> = {
      "#service-videos": "videos",
      "#biography": "bio",
      "#family": "family",
      "#media": "media",
      "#gallery": "media",
      "#events": "events",
      "#tributes": "tributes",
      "#care": "care",
      "#share": "share",
    };
    const expandFromHash = () => {
      const key = hashToKey[window.location.hash];
      if (key) setExpanded((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    };
    expandFromHash();
    window.addEventListener("hashchange", expandFromHash);
    return () => window.removeEventListener("hashchange", expandFromHash);
  }, []);

  const toggleSection = (key: MemorialSectionKey) =>
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  const sectionClass = "mb-8 min-w-0 scroll-mt-24 sm:mb-10";

  const renderCollapsible = (
    key: MemorialSectionKey,
    id: string,
    title: string,
    body: ReactNode,
    extraClass = ""
  ) => {
    const isOpen = expanded[key];
    return (
      <section id={id} className={`${sectionClass} ${extraClass}`.trim()}>
        {id === "media" && <div id="gallery" className="scroll-mt-24" />}
        <button
          type="button"
          onClick={() => toggleSection(key)}
          aria-expanded={isOpen}
          className="group mb-3 flex w-full items-center justify-between gap-3 border-b border-gold-400/50 pb-2 text-left transition-colors hover:border-maroon-400"
        >
          <span className="font-serif text-xl text-maroon-800 sm:text-2xl">
            {title}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-xs font-medium text-stone-600 group-hover:border-maroon-300 group-hover:text-maroon-800">
            {isOpen ? "Collapse ▾" : "Expand ▸"}
          </span>
        </button>
        {isOpen && <div className="min-w-0">{body}</div>}
      </section>
    );
  };

  const sections: Record<MemorialSectionKey, ReactNode> = {
    videos:
      (memorial.bookConfig?.funeralVideos?.length ?? 0) > 0
        ? renderCollapsible(
            "videos",
            "service-videos",
            "Funeral Service Live Stream & Videos",
            <div className="space-y-6">
              {memorial.bookConfig!.funeralVideos!.map((vid) => {
                const parsed = parseVideoUrl(vid.url);
                return (
                  <div
                    key={vid.id}
                    className="overflow-hidden rounded-xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {vid.kind === "livestream" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                            ● Live Stream
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-maroon-100 px-2.5 py-0.5 text-[11px] font-medium text-maroon-900">
                            Recorded Video
                          </span>
                        )}
                        <h3 className="font-serif text-base font-semibold text-maroon-900 sm:text-lg">
                          {vid.title || "Service Video"}
                        </h3>
                      </div>
                      <a
                        href={parsed.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-maroon-300 bg-white px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
                      >
                        {parsed.provider === "youtube"
                          ? "Watch on YouTube ↗"
                          : "Open video link ↗"}
                      </a>
                    </div>
                    {(vid.scheduledAt || vid.note) && (
                      <p className="mt-1.5 text-xs text-stone-600">
                        {[vid.scheduledAt, vid.note].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    {parsed.embedUrl && (
                      <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg bg-black shadow-sm">
                        <iframe
                          src={parsed.embedUrl}
                          title={vid.title || "Service Video"}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        : null,
    bio: renderCollapsible(
      "bio",
      "biography",
      "Biography",
      <BiographyHomePreview
        slug={slug}
        biography={memorial.biography}
        lifeHistory={memorial.lifeHistory}
      />
    ),
    family: renderCollapsible(
      "family",
      "family",
      "Family Tree",
      family.length > 0 ? (
        <div className="-mx-4 min-w-0 sm:mx-0">
          <FamilyTreeView memorial={memorial} members={family} />
        </div>
      ) : (
        <p className="text-sm text-stone-500">
          Family members will appear here when added.
        </p>
      )
    ),
    media: renderCollapsible(
      "media",
      "media",
      "Media",
      <>
        <p className="mb-3 text-sm text-stone-600 sm:mb-4">
          Photos, videos, and voice recordings shared on this memorial.
        </p>
        {mediaLocked ? (
          <MediaAccessGate
            memorialId={memorial.memorialId}
            family={family}
            onGranted={onMediaGranted}
          />
        ) : photos.length === 0 && videos.length === 0 && audios.length === 0 ? (
          <p className="text-sm text-stone-500">No media published yet.</p>
        ) : (
          <div className="space-y-8 sm:space-y-10">
            {photos.length > 0 && (
              <div className="min-w-0">
                <h3 className="mb-3 font-serif text-base text-maroon-800 sm:text-lg">
                  Photos
                </h3>
                <MediaGallery items={photos} />
              </div>
            )}
            {videos.length > 0 && (
              <div className="min-w-0">
                <h3 className="mb-3 font-serif text-base text-maroon-800 sm:text-lg">
                  Videos
                </h3>
                <MediaGallery items={videos} />
              </div>
            )}
            {audios.length > 0 && (
              <div className="min-w-0">
                <h3 className="mb-3 font-serif text-base text-maroon-800 sm:text-lg">
                  Voice recordings
                </h3>
                <MediaGallery items={audios} />
              </div>
            )}
          </div>
        )}
      </>
    ),
    events: (
      <section id="events" className={sectionClass}>
        <SectionTitle title="Events & RSVP" />
        {events.length > 0 ? (
          <div className="space-y-3">
            {events.map((ev) => {
              const rsvpPath = `/memorial/${slug}/events/${ev.eventId}/rsvp`;
              return (
                <div
                  key={ev.eventId}
                  className="min-w-0 rounded-xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4"
                >
                  <Link href={rsvpPath} className="block min-w-0">
                    <p className="break-words font-medium text-maroon-800 hover:underline">
                      {ev.title}
                    </p>
                    <p className="text-sm text-stone-600">
                      {formatDate(ev.date)}
                      {ev.startTime ? ` · ${ev.startTime}` : ""}
                    </p>
                    {ev.location && (
                      <p className="break-words text-sm text-stone-500">
                        {ev.location}
                      </p>
                    )}
                  </Link>
                  <div className="mt-3 overflow-x-auto">
                    <EventPhotoGallery photos={ev.photos} size="md" />
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
                    <Link
                      href={rsvpPath}
                      className="text-sm text-maroon-700 underline"
                    >
                      View event &amp; RSVP
                    </Link>
                    <button
                      type="button"
                      className="text-left text-sm text-emerald-800 underline"
                      onClick={() => {
                        const url = buildEventWhatsAppShare({
                          memorialName: memorial.fullName,
                          title: ev.title,
                          date: formatDate(ev.date),
                          location: ev.location,
                          rsvpUrl: `${window.location.origin}${rsvpPath}`,
                        });
                        window.open(url, "_blank", "noopener,noreferrer");
                      }}
                    >
                      Share on WhatsApp
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-stone-500">
            No remembrance events listed yet.
          </p>
        )}
      </section>
    ),
    care: renderCollapsible(
      "care",
      "care",
      "Care & Remembrance",
      <CarePanel
        memorialId={memorial.memorialId}
        care={care}
        onCreated={onCareCreated}
        compact={false}
      />
    ),
    tributes: renderCollapsible(
      "tributes",
      "tributes",
      "Tributes & Memories",
      <div className="space-y-3 sm:space-y-4">
        {tributes.length > 0 ? (
          tributes.map((t) => <TributeCard key={t.tributeId} tribute={t} />)
        ) : (
          <p className="text-sm text-stone-500">
            No tributes published yet. Be the first to share a memory.
          </p>
        )}
      </div>
    ),
    share: renderCollapsible(
      "share",
      "share",
      "Share your memory",
      <div className="rounded-xl border border-maroon-200 bg-maroon-50 p-4 text-center sm:p-8">
        <p className="text-sm text-stone-600">
          Family and friends can leave a tribute — write it, speak it, or both.
          Tributes appear after the family admin approves them.
        </p>
        <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
          <Link
            href={`/memorial/${slug}/contribute`}
            className="inline-block w-full rounded-lg bg-maroon-700 px-6 py-2.5 text-white hover:bg-maroon-800 sm:w-auto"
          >
            Write a tribute
          </Link>
          <Link
            href={`/memorial/${slug}/contribute?voice=1`}
            className="inline-block w-full rounded-lg border border-maroon-300 bg-white px-6 py-2.5 text-maroon-800 hover:bg-maroon-50 sm:w-auto"
          >
            Voice a new memory
          </Link>
        </div>
      </div>
    ),
  };

  return (
    <div className="min-w-0 space-y-0">
      {sectionOrder.map((key) => (
        <div key={key} className="min-w-0">
          {sections[key]}
        </div>
      ))}
    </div>
  );
}

type Speakable =
  | { kind: "text"; text: string }
  | { kind: "media"; el: HTMLMediaElement };

/** Pick TTS language from script: Tamil, Sinhala, or English. */
function detectSpeechLang(text: string): string {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0D80-\u0DFF]/.test(text)) return "si-LK";
  return "en-AU";
}

function pickSpeechVoice(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;
  const normalized = lang.toLowerCase().replace("_", "-");
  const prefix = normalized.split("-")[0];
  return (
    voices.find((v) => v.lang.replace("_", "-").toLowerCase() === normalized) ??
    voices.find((v) =>
      v.lang.replace("_", "-").toLowerCase().startsWith(prefix)
    ) ??
    null
  );
}

function ensureSpeechVoices(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      resolve();
      return;
    }
    if (window.speechSynthesis.getVoices().length > 0) {
      resolve();
      return;
    }
    const done = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", done);
      resolve();
    };
    window.speechSynthesis.addEventListener("voiceschanged", done);
    window.setTimeout(done, 500);
  });
}

/**
 * Build read-aloud queue: play <audio> when present; otherwise speak text.
 * Skip <video>. Inside [data-speak-block] with audio, play audio only (no TTS of transcript).
 */
function collectSpeakable(root: HTMLElement): Speakable[] {
  const out: Speakable[] = [];

  function walkText(node: Node) {
    if (node instanceof HTMLElement) {
      if (node.matches("audio, video, button, a, script, style, .no-read, .no-print")) {
        return;
      }
      if (node.matches("br")) {
        out.push({ kind: "text", text: "\n" });
        return;
      }
      const isBlock = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE)$/i.test(
        node.tagName
      );
      for (const child of Array.from(node.childNodes)) walkText(child);
      if (isBlock) out.push({ kind: "text", text: "\n" });
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.replace(/[ \t\f\v]+/g, " ").trim();
      if (text) out.push({ kind: "text", text });
    }
  }

  function walk(node: Node) {
    if (!(node instanceof HTMLElement)) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent?.replace(/[ \t\f\v]+/g, " ").trim();
        if (text) out.push({ kind: "text", text });
      }
      return;
    }

    if (node.matches("video, button, a, script, style, .no-read, .no-print")) {
      return;
    }
    if (node.matches("audio")) {
      out.push({ kind: "media", el: node as HTMLMediaElement });
      return;
    }
    if (node.matches("br")) {
      out.push({ kind: "text", text: "\n" });
      return;
    }

    // Tribute (or similar): audio wins over reading the written message.
    if (node.matches("[data-speak-block]")) {
      const audios = node.querySelectorAll<HTMLAudioElement>("audio");
      if (audios.length > 0) {
        audios.forEach((el) => out.push({ kind: "media", el }));
        return;
      }
      walkText(node);
      out.push({ kind: "text", text: "\n" });
      return;
    }

    const isBlock = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE)$/i.test(
      node.tagName
    );
    for (const child of Array.from(node.childNodes)) walk(child);
    if (isBlock) out.push({ kind: "text", text: "\n" });
  }

  walk(root);

  const merged: Speakable[] = [];
  for (const item of out) {
    const last = merged[merged.length - 1];
    if (item.kind === "text" && last?.kind === "text") {
      const join =
        last.text.endsWith("\n") || item.text.startsWith("\n") ? "" : " ";
      last.text = `${last.text}${join}${item.text}`
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n[ \t]+/g, "\n");
    } else {
      merged.push(item);
    }
  }
  return merged.filter(
    (item) => item.kind === "media" || item.text.replace(/\s+/g, "").length > 0
  );
}

/** Chrome/Safari often truncate a single long SpeechSynthesisUtterance (e.g. a poem). */
function splitSpeechChunks(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const byLine = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const line of byLine) {
    // Further split very long lines on sentence boundaries.
    const parts = line.match(/[^.!?。！？]+[.!?。！？]*|[^.!?。！？]+$/g) ?? [line];
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      // Keep chunks short enough that engines do not silently stop mid-speak.
      if (trimmed.length <= 180) {
        chunks.push(trimmed);
      } else {
        for (let i = 0; i < trimmed.length; i += 160) {
          const slice = trimmed.slice(i, i + 160).trim();
          if (slice) chunks.push(slice);
        }
      }
    }
  }
  return chunks;
}

function speakChunk(
  text: string,
  lang: string,
  shouldAbort: () => boolean
): Promise<void> {
  return new Promise((resolve) => {
    if (
      shouldAbort() ||
      !text.trim() ||
      typeof window === "undefined" ||
      !window.speechSynthesis
    ) {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95;
    const voice = pickSpeechVoice(lang);
    if (voice) utterance.voice = voice;
    // Chrome bug: synthesis pauses forever after ~15s unless nudged.
    const keepAlive = window.setInterval(() => {
      if (shouldAbort() || !window.speechSynthesis.speaking) return;
      window.speechSynthesis.pause();
      window.speechSynthesis.resume();
    }, 8000);
    const done = () => {
      window.clearInterval(keepAlive);
      resolve();
    };
    utterance.onend = done;
    utterance.onerror = done;
    window.speechSynthesis.speak(utterance);
  });
}

async function speakText(
  text: string,
  shouldAbort: () => boolean
): Promise<void> {
  if (
    shouldAbort() ||
    !text.trim() ||
    typeof window === "undefined" ||
    !window.speechSynthesis
  ) {
    return;
  }
  await ensureSpeechVoices();
  if (shouldAbort()) return;
  const chunks = splitSpeechChunks(text);
  for (const chunk of chunks) {
    if (shouldAbort()) return;
    const lang = detectSpeechLang(chunk);
    await speakChunk(chunk, lang, shouldAbort);
  }
}

function playMediaElement(
  el: HTMLMediaElement,
  shouldAbort: () => boolean
): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearInterval(onAbort);
      el.removeEventListener("ended", finish);
      el.removeEventListener("error", finish);
      resolve();
    };
    const onAbort = window.setInterval(() => {
      if (!shouldAbort()) return;
      el.pause();
      finish();
    }, 50);
    if (shouldAbort()) {
      el.pause();
      finish();
      return;
    }
    el.addEventListener("ended", finish);
    el.addEventListener("error", finish);
    try {
      el.currentTime = 0;
    } catch {
      // ignore seek errors on some streams
    }
    void el.play().catch(() => finish());
  });
}

function AutoFitBookText({
  text,
  lang,
}: {
  text: string;
  lang?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [fontSize, setFontSize] = useState(14);
  const [lineHeight, setLineHeight] = useState(1.5);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const p = textRef.current;
    if (!box || !p) return;

    const fit = () => {
      const availH = box.clientHeight;
      if (availH <= 0) return;

      // Start at comfortable size and step down until everything fits with no scroll.
      let size = 14.5;
      let lh = 1.5;
      p.style.fontSize = `${size}px`;
      p.style.lineHeight = String(lh);

      while (p.scrollHeight > availH && size > 8) {
        size = Math.round((size - 0.5) * 10) / 10;
        lh = size <= 11 ? 1.32 : size <= 12.5 ? 1.4 : 1.48;
        p.style.fontSize = `${size}px`;
        p.style.lineHeight = String(lh);
      }

      setFontSize(size);
      setLineHeight(lh);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text]);

  return (
    <div
      ref={boxRef}
      className="flex h-full w-full items-center justify-center overflow-hidden px-1"
    >
      <p
        ref={textRef}
        lang={lang}
        style={{ fontSize: `${fontSize}px`, lineHeight }}
        className="w-full max-w-md whitespace-pre-wrap text-left text-stone-700"
      >
        {text}
      </p>
    </div>
  );
}

function AutoFitScaleBox({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;

    const fit = () => {
      const availW = box.clientWidth;
      const availH = box.clientHeight;
      const natW = inner.scrollWidth || inner.offsetWidth;
      const natH = inner.scrollHeight || inner.offsetHeight;
      if (!availW || !availH || !natW || !natH) return;
      // Leave a small 4% safety margin so ornate frame / garland edges never clip.
      const next = Math.min((availW * 0.96) / natW, (availH * 0.96) / natH, 1.35);
      setScale(Math.max(0.35, Math.round(next * 1000) / 1000));
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <div
        ref={innerRef}
        style={{ transform: `scale(${scale})` }}
        className="origin-center shrink-0 p-5"
      >
        {children}
      </div>
    </div>
  );
}

/** Single-page tribute ids used to omit -p1; keep the reader on that first leaf. */
function tributePageIdAlias(keepId: string, nextId: string): boolean {
  const unsuffixed = /^tribute-(?!shared-)(.+)$/.exec(keepId);
  if (unsuffixed && !/-p\d+$/.test(keepId)) {
    return nextId === `tribute-${unsuffixed[1]}-p1`;
  }
  const firstPart = /^tribute-(?!shared-)(.+)-p1$/.exec(keepId);
  if (firstPart) {
    return nextId === `tribute-${firstPart[1]}`;
  }
  return false;
}

function BookMemorial({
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

  const pages = useMemo<BookPage[]>(() => {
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
  }, [
    audios,
    care,
    events,
    family,
    memorial.bookPhotoMode,
    memorial.bookSectionOrder,
    memorial.bookSelectedPhotoIds,
    memorial.bookTributeMode,
    memorial.bookTributeIds,
    memorial.bookCoverMode,
    memorial.bookCoverMediaId,
    memorial.bookCoverBottomMediaId,
    memorial.profilePhotoUrl,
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
  ]);

  const [page, setPage] = useState(0);
  const [turnDir, setTurnDir] = useState<"next" | "prev" | null>(null);
  const [reading, setReading] = useState(false);
  const [showPrintOptions, setShowPrintOptions] = useState(openPrintOptions);
  const [printSectionIds, setPrintSectionIds] = useState<string[]>([]);
  /** When true, print job is family-tree-only (landscape-friendly). */
  const [familyOnlyPrint, setFamilyOnlyPrint] = useState(false);
  /** Book print paper size (family-only print always uses A4 landscape). */
  const [printPaperSize, setPrintPaperSize] = useState<"a5" | "a4">("a5");
  const [docxBusy, setDocxBusy] = useState(false);
  const [docxError, setDocxError] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const bookScrollRef = useRef<HTMLDivElement>(null);
  const printRootRef = useRef<HTMLDivElement>(null);
  const abortReadRef = useRef(false);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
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

  // Keep print selection in sync with available book pages.
  // Default: include Cover (with photo) once — skip Portrait when Cover is present
  // so name/photo do not print twice.
  useEffect(() => {
    const ids = pages.map((p) => p.id);
    setPrintSectionIds((prev) => {
      const withoutDupPortrait = (list: string[]) =>
        list.filter(
          (id) => !(id === "portrait" && list.includes("cover"))
        );
      if (prev.length === 0) return withoutDupPortrait(ids);
      const kept = prev.filter((id) => ids.includes(id));
      const added = ids.filter((id) => !prev.includes(id));
      return withoutDupPortrait([...kept, ...added]);
    });
  }, [pages]);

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

  useEffect(() => {
    return () => {
      abortReadRef.current = true;
      window.speechSynthesis?.cancel();
    };
  }, []);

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
  const familyPage = pages.find((p) => p.id === "family");
  const printPages = (() => {
    if (familyOnlyPrint) return pages.filter((p) => p.id === "family");
    const selected = pages.filter((p) => printSectionIds.includes(p.id));
    // Cover already shows memorial identity + photo — drop duplicate portrait.
    if (selected.some((p) => p.id === "cover")) {
      return selected.filter((p) => p.id !== "portrait");
    }
    return selected;
  })();
  const printIncludesCover = printPages.some((p) => p.id === "cover");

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

  function stopReading() {
    abortReadRef.current = true;
    window.speechSynthesis?.cancel();
    window.setTimeout(() => window.speechSynthesis?.cancel(), 0);
    const root = articleRef.current ?? bookScrollRef.current;
    root?.querySelectorAll("audio, video").forEach((node) => {
      const media = node as HTMLMediaElement;
      media.pause();
    });
    setReading(false);
  }

  async function readAloud() {
    if (reading) {
      stopReading();
      return;
    }
    // Prefer the visible page; fall back to the book scroller.
    const root =
      articleRef.current ??
      bookScrollRef.current?.querySelector<HTMLElement>(
        `[data-book-page="${page}"]`
      ) ??
      null;
    if (!root) return;
    abortReadRef.current = false;
    setReading(true);
    root.querySelectorAll("audio, video").forEach((node) => {
      (node as HTMLMediaElement).pause();
    });
    await ensureSpeechVoices();
    const items = collectSpeakable(root);
    const shouldAbort = () => abortReadRef.current;
    for (const item of items) {
      if (shouldAbort()) break;
      if (item.kind === "text") {
        await speakText(item.text, shouldAbort);
      } else {
        await playMediaElement(item.el, shouldAbort);
      }
    }
    setReading(false);
  }

  function clearTreePrintScale(inner: HTMLElement, host: HTMLElement) {
    inner.style.transform = "";
    inner.style.transformOrigin = "";
    inner.style.width = "";
    inner.style.zoom = "";
    host.style.height = "";
    host.style.width = "";
    host.style.overflow = "";
    host.style.zoom = "";
  }

  function scalePrintFamilyTrees(landscape: boolean) {
    const root = printRootRef.current;
    if (!root) return;

    // Lay out off-screen at a wide width so partner siblings are not clipped
    // during measurement. Print CSS overrides visibility/position for output.
    root.classList.add("book-print-only--measure");
    root.style.width = "3200px";
    void root.offsetWidth;

    const inners = root.querySelectorAll<HTMLElement>(".family-tree-inner");
    // Landscape A4 content width ≈ 10.5in − margins; stay under that.
    const maxWidth = landscape ? 1080 : 700;

    inners.forEach((inner) => {
      const host = inner.closest(".family-tree") as HTMLElement | null;
      if (!host) return;
      clearTreePrintScale(inner, host);

      const natural = Math.max(inner.scrollWidth, inner.offsetWidth, 1);
      const naturalHeight = Math.max(inner.scrollHeight, inner.offsetHeight, 1);
      if (natural < 40 || naturalHeight < 40) return;

      const scale = Math.min(1, maxWidth / natural);

      // Prefer zoom: it shrinks the layout box. transform:scale() leaves a wide
      // layout box that print engines clip — cutting off partner siblings.
      const supportsZoom = typeof inner.style.zoom === "string";
      if (supportsZoom) {
        inner.style.zoom = String(scale);
        host.style.overflow = "visible";
        host.style.width = "max-content";
        host.style.maxWidth = "none";
      } else {
        inner.style.transformOrigin = "top left";
        inner.style.transform = `scale(${scale})`;
        host.style.width = `${Math.ceil(natural * scale)}px`;
        host.style.height = `${Math.ceil(naturalHeight * scale) + 24}px`;
        host.style.overflow = "hidden";
      }
    });

    // Keep --measure through print so rail ResizeObservers do not see 0×0 and
    // wipe horizontal connectors. @media print forces the tree on-page/visible.
  }

  function resetPrintFamilyTrees() {
    const root = printRootRef.current;
    if (!root) return;
    root.classList.remove("book-print-only--measure");
    root.style.width = "";
    root.querySelectorAll<HTMLElement>(".family-tree-inner").forEach((inner) => {
      const host = inner.closest(".family-tree") as HTMLElement | null;
      if (host) clearTreePrintScale(inner, host);
      else {
        inner.style.transform = "";
        inner.style.transformOrigin = "";
        inner.style.zoom = "";
      }
    });
  }

  function clearPrintBookPageScales() {
    const root = printRootRef.current;
    if (!root) return;
    root
      .querySelectorAll<HTMLElement>(".book-print-page__fit")
      .forEach((el) => {
        el.style.transform = "";
        el.style.transformOrigin = "";
        el.style.zoom = "";
        el.style.width = "";
        el.style.height = "";
      });
  }

  /**
   * Scale each non-family print leaf so its content fits inside one A5 page
   * (no spill onto a second sheet / no vertical "scroll" in the PDF).
   */
  function scalePrintBookPages() {
    const root = printRootRef.current;
    if (!root) return;

    // Measure at true A5 CSS size so scale math matches print output.
    root.classList.add("book-print-only--measure");
    root.style.width = "148mm";
    void root.offsetWidth;

    root
      .querySelectorAll<HTMLElement>(
        ".book-print-page:not(.book-print-page--family)"
      )
      .forEach((page) => {
        const fit = page.querySelector<HTMLElement>(".book-print-page__fit");
        const sheet = page.querySelector<HTMLElement>(".book-print-page__sheet");
        if (!fit || !sheet) return;

        fit.style.transform = "";
        fit.style.zoom = "";
        fit.style.width = "";
        void fit.offsetHeight;

        const availH = sheet.clientHeight || page.clientHeight;
        const availW = sheet.clientWidth || page.clientWidth;
        const contentH = Math.max(fit.scrollHeight, fit.offsetHeight, 1);
        const contentW = Math.max(fit.scrollWidth, fit.offsetWidth, 1);
        if (!availH || !availW) return;

        // Small safety margin so ornate edges / headings don't clip.
        const scale = Math.min(
          1,
          (availH * 0.98) / contentH,
          (availW * 0.98) / contentW
        );
        if (scale >= 0.995) return;

        const supportsZoom = typeof fit.style.zoom === "string";
        if (supportsZoom) {
          fit.style.zoom = String(Math.max(0.35, scale));
        } else {
          fit.style.transformOrigin = "top center";
          fit.style.transform = `scale(${Math.max(0.35, scale)})`;
          fit.style.width = `${100 / Math.max(0.35, scale)}%`;
        }
      });
  }

  function runPrint(opts: { familyOnly: boolean; paperSize?: "a5" | "a4" }) {
    const landscape = opts.familyOnly;
    const paperSize = opts.paperSize ?? printPaperSize;
    stopReading();

    // Commit print mode before opening the dialog so we never print the cover
    // (or stale section selection) instead of the family tree.
    flushSync(() => {
      setFamilyOnlyPrint(opts.familyOnly);
    });

    const pageStyleId = "kalvettu-print-page-size";
    document.getElementById(pageStyleId)?.remove();
    document.body.classList.remove(
      "print-family-landscape",
      "print-kalvettu-a5",
      "print-kalvettu-a4"
    );

    const style = document.createElement("style");
    style.id = pageStyleId;
    if (landscape) {
      document.body.classList.add("print-family-landscape");
      // Slightly tighter margins to fit wide partner-sibling rows.
      style.textContent = "@page { size: A4 landscape; margin: 0.3in; }";
    } else if (paperSize === "a4") {
      document.body.classList.add("print-kalvettu-a4");
      // A5 leaf centered on A4 — useful when the printer only has A4 paper.
      style.textContent = "@page { size: A4 portrait; margin: 0; }";
    } else {
      document.body.classList.add("print-kalvettu-a5");
      // Exact A5 leaf — one book page per printed page, no extra browser margins.
      style.textContent = "@page { size: A5 portrait; margin: 0; }";
    }
    document.head.appendChild(style);

    const cleanup = () => {
      resetPrintFamilyTrees();
      clearPrintBookPageScales();
      document.body.classList.remove(
        "print-family-landscape",
        "print-kalvettu-a5",
        "print-kalvettu-a4"
      );
      document.getElementById(pageStyleId)?.remove();
      setFamilyOnlyPrint(false);
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);

    // Mount → measure → scale → print.
    window.setTimeout(() => {
      const root = printRootRef.current;
      if (landscape) {
        if (root) {
          root.classList.add("book-print-only--measure");
          root.style.width = "3200px";
          void root.offsetWidth;
        }
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            scalePrintFamilyTrees(landscape);
            window.setTimeout(() => window.print(), 100);
          });
        });
      } else {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            scalePrintBookPages();
            // Keep measure class through print so layout matches PDF; print CSS
            // forces visibility. Clear width override so A5 CSS sizes apply.
            if (root) {
              root.style.width = "";
            }
            window.setTimeout(() => window.print(), 120);
          });
        });
      }
    }, 120);
  }

  function printAsPdf() {
    if (printSectionIds.length === 0) return;
    runPrint({ familyOnly: false, paperSize: printPaperSize });
  }

  function printFamilyTreeSeparately() {
    if (!familyPage) return;
    runPrint({ familyOnly: true });
  }

  function printBookWithoutFamily() {
    const withoutFamily = pages.map((p) => p.id).filter((id) => id !== "family");
    if (withoutFamily.length === 0) return;
    setPrintSectionIds(withoutFamily);
    setFamilyOnlyPrint(false);
    // Wait for React to drop the family page from the print DOM, then print.
    window.setTimeout(
      () => runPrint({ familyOnly: false, paperSize: printPaperSize }),
      40
    );
  }

  function togglePrintSection(id: string) {
    setPrintSectionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function downloadWordDocx() {
    if (printSectionIds.length === 0 || docxBusy) return;
    setDocxBusy(true);
    setDocxError(null);
    try {
      // Preserve the order shown in the print checklist / book pages.
      const orderedIds = pages
        .map((p) => p.id)
        .filter((id) => printSectionIds.includes(id));
      const sections = buildKalvettuDocxSections({
        memorial,
        tributes,
        family,
        photos,
        coverPhotos,
        selectedPageIds: orderedIds,
      });
      await downloadKalvettuDocx({
        memorialName: memorial.fullName,
        slug: slug || memorial.slug || "kalvettu",
        sections,
      });
    } catch (err) {
      setDocxError(
        err instanceof Error
          ? err.message
          : "Could not create the Word document."
      );
    } finally {
      setDocxBusy(false);
    }
  }

  async function downloadFamilyTreeWord() {
    if (!familyPage || docxBusy) return;
    setDocxBusy(true);
    setDocxError(null);
    try {
      const section = buildFamilyTreeDocxSection(memorial, family);
      await downloadKalvettuDocx({
        memorialName: memorial.fullName,
        slug: slug || memorial.slug || "kalvettu",
        sections: [section],
        filename: `${slug || memorial.slug || "kalvettu"}-family-tree.docx`,
        subtitle: "வம்சாவளி · Family tree (Word export)",
      });
    } catch (err) {
      setDocxError(
        err instanceof Error
          ? err.message
          : "Could not create the family tree Word document."
      );
    } finally {
      setDocxBusy(false);
    }
  }

  return (
    <TributeViewScaleContext.Provider value={tributeFontScale}>
    <section
      className="mx-auto w-full max-w-4xl"
    >
      <div className="no-print mb-3 flex flex-col gap-3 text-sm text-stone-600 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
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
          <button
            type="button"
            onClick={() => setShowPrintOptions((o) => !o)}
            className="w-full rounded-lg border border-maroon-300 px-3 py-2 text-sm text-maroon-800 hover:bg-maroon-50 sm:w-auto sm:py-1.5"
          >
            {showPrintOptions ? "Hide print options" : "Print / Save as PDF"}
          </button>
        </div>
      </div>

      {showPrintOptions && (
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
        }`}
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

      <div className="no-print mt-4 flex flex-col gap-2 sm:flex-row sm:justify-between">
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
      <div ref={printRootRef} className="book-print-only" aria-hidden>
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

function RememberedWithLoveStats({ care }: { care: CareGesture[] }) {
  const counts = countCareGestures(care);
  const total = totalCareGestures(care);

  return (
    <section
      className="no-print border-b border-stone-200 bg-cream-100/80 px-3 py-6 sm:px-4 sm:py-8"
      aria-label="Remembrance statistics"
    >
      <div className="mx-auto max-w-4xl text-center">
        <p className="font-serif text-lg text-maroon-800 sm:text-2xl">
          Remembered with love
        </p>
        {total > 0 ? (
          <p className="mt-1 text-sm text-stone-500">
            {total} gesture{total === 1 ? "" : "s"} of care
          </p>
        ) : (
          <p className="mt-1 text-sm text-stone-500">
            Be the first to leave a gesture below
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 sm:mt-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-6 md:grid-cols-4 lg:grid-cols-7">
          {CARE_STAT_ORDER.map((kind) => (
            <div key={kind} className="min-w-0 px-1">
              <p className="font-serif text-2xl tabular-nums text-maroon-800 sm:text-4xl">
                {counts[kind]}
              </p>
              <p className="mt-1 break-words text-[0.65rem] uppercase tracking-wider text-stone-500 sm:text-xs">
                <span aria-hidden className="mr-1">
                  {CARE_GESTURE_META[kind].emoji}
                </span>
                {CARE_GESTURE_META[kind].statLabel}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CarePanel({
  memorialId,
  care,
  onCreated,
  compact,
}: {
  memorialId: string;
  care: CareGesture[];
  onCreated: (entry: CareGesture) => void;
  compact: boolean;
}) {
  const [selected, setSelected] = useState<CareGestureKind[]>(["flowers"]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [gestureSort, setGestureSort] = useState<"desc" | "asc">("desc");
  const gestureRowRef = useRef<HTMLUListElement>(null);

  function scrollGestures(direction: -1 | 1) {
    const el = gestureRowRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(el.clientWidth * 0.9, 260),
      behavior: "smooth",
    });
  }

  function toggleGesture(kind: CareGestureKind) {
    setSelected((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (selected.length === 0) {
      setError("Choose at least one gesture.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const rows = await api.care.create(memorialId, {
        gestures: selected,
        name: name.trim() || undefined,
        note: note.trim() || undefined,
      });
      for (const row of rows) {
        onCreated(row);
      }
      setName("");
      setNote("");
      setSelected(["flowers"]);
      setMessage(
        rows.length > 1
          ? `Thank you — your ${rows.length} gestures appear on the offering tray above.`
          : "Thank you — your gesture appears on the offering tray above."
      );
    } catch (err) {
      const raw =
        err instanceof Error ? err.message : "Could not submit remembrance";
      setError(
        /must be one of the following values/i.test(raw)
          ? `${raw} Open /api/health and confirm apiRevision is care-manual-validate-v6, then redeploy App Runner from the latest main (source directory: backend).`
          : raw
      );
    } finally {
      setBusy(false);
    }
  }

  const sortedGestures = useMemo(() => {
    const rows = care.filter((entry) => entry.approved !== false);
    return [...rows].sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return gestureSort === "desc" ? bTime - aTime : aTime - bTime;
    });
  }, [care, gestureSort]);

  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      <form
        onSubmit={submit}
        className="min-w-0 rounded-xl border border-stone-200 bg-white p-3 shadow-sm sm:p-5"
      >
        <p className="text-sm text-stone-600">
          Leave a quiet gesture of care — you can select more than one. They
          appear on the offering tray beneath the portrait.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {CARE_STAT_ORDER.map((kind) => {
            const active = selected.includes(kind);
            return (
              <button
                key={kind}
                type="button"
                onClick={() => toggleGesture(kind)}
                aria-pressed={active}
                className={`rounded-lg border px-3 py-2.5 text-left text-sm ${
                  active
                    ? "border-maroon-300 bg-maroon-50 text-maroon-800"
                    : "border-stone-200 bg-white text-stone-700"
                }`}
              >
                <span className="mr-1" aria-hidden>
                  {CARE_GESTURE_META[kind].emoji}
                </span>
                <span className="break-words">
                  {CARE_GESTURE_META[kind].actionLabel}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-stone-500">
          {selected.length === 0
            ? "Select one or more gestures."
            : `${selected.length} selected`}
        </p>
        <div
          className={`mt-4 grid min-w-0 gap-3 ${
            compact ? "" : "sm:grid-cols-2 sm:items-start"
          }`}
        >
          <FormInput
            label="Your name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
          />
          <TextAreaInput
            label="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={280}
            rows={compact ? 2 : 3}
          />
        </div>
        {error && (
          <p className="mt-2 break-words text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {message && <p className="mt-2 text-sm text-green-700">{message}</p>}
        <button
          type="submit"
          disabled={busy || selected.length === 0}
          className="mt-4 w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {busy
            ? "Saving…"
            : selected.length > 1
              ? `Leave ${selected.length} gestures`
              : "Leave this gesture"}
        </button>
      </form>

      <div className="min-w-0 rounded-xl border border-maroon-200/70 bg-cream-50/80 p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h4 className="font-serif text-lg text-maroon-800 sm:text-xl">
            Recent gestures
            {sortedGestures.length > 0 && (
              <span className="ml-2 font-sans text-xs font-normal text-stone-500">
                ({sortedGestures.length})
              </span>
            )}
          </h4>
          {sortedGestures.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <span className="shrink-0">Sort</span>
                <select
                  value={gestureSort}
                  onChange={(e) =>
                    setGestureSort(e.target.value === "asc" ? "asc" : "desc")
                  }
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-700"
                  aria-label="Sort gestures by time"
                >
                  <option value="desc">Newest first</option>
                  <option value="asc">Oldest first</option>
                </select>
              </label>
              {sortedGestures.length > 3 && (
                <div className="no-print flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => scrollGestures(-1)}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                    aria-label="Scroll to previous gestures"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollGestures(1)}
                    className="rounded-lg border border-maroon-300 bg-maroon-50 px-2.5 py-1.5 text-sm font-medium text-maroon-800 hover:bg-maroon-100"
                    aria-label="Scroll to next gestures"
                  >
                    →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        {sortedGestures.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">
            No gestures yet. Be the first to leave one.
          </p>
        ) : (
          <ul
            ref={gestureRowRef}
            className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
          >
            {sortedGestures.map((entry) => (
              <li
                key={entry.careId}
                className="w-[82%] shrink-0 snap-start rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:w-[calc((100%-0.75rem)/2)] lg:w-[calc((100%-1.5rem)/3)]"
              >
                <p className="break-words text-base font-medium text-maroon-800">
                  {CARE_GESTURE_META[entry.gesture]?.emoji ?? "💛"}{" "}
                  {CARE_GESTURE_META[entry.gesture]?.actionLabel ??
                    entry.gesture}
                </p>
                <p className="mt-1 text-sm text-stone-500">
                  {entry.name?.trim() || "Anonymous"} •{" "}
                  {formatDate(entry.createdAt)}
                </p>
                {entry.note && (
                  <p className="mt-2 break-words text-sm leading-relaxed text-stone-700">
                    {entry.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
