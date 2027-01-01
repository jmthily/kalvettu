"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { ImportConnectedFamilyMember } from "@/components/ImportConnectedFamilyMember";
import { TributeCard } from "@/components/TributeCard";
import { MediaGallery } from "@/components/MediaGallery";
import { MediaAccessGate } from "@/components/MediaAccessGate";
import { memorialMediaIsPrivate } from "@/lib/media-access";
import { TranslateToEnglish } from "@/components/TranslateToEnglish";
import {
  eventDescriptionScope,
  memorialTamilNameScope,
} from "@/lib/translation-scope";
import { biographyPlainText } from "@/lib/tribute-html";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
import { BookMemorial } from "@/components/book/BookMemorial";
import { SectionTitle } from "@/components/SectionTitle";
import { FormInput, TextAreaInput } from "@/components/FormInput";
import { formatDate, formatLifeDates } from "@/lib/utils";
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
import type { FuneralVideoItem } from "@/lib/kalvettu-book-config";
import { EventPhotoGallery } from "@/components/EventPhotoGallery";
import { MemorialPortraitGestures } from "@/components/MemorialPortraitGestures";
import {
  normalizeSectionExpanded,
  normalizeSectionOrder,
  type MemorialSectionKey,
} from "@/lib/memorial-sections";
import { isBookCoverPhoto } from "@/lib/book-cover";
import { parseVideoUrl } from "@/lib/video-embed";
import {
  CARE_GESTURE_META,
  CARE_STAT_ORDER,
  countCareGestures,
  totalCareGestures,
} from "@/lib/care-gestures";
import { memorialHasFeature } from "@/lib/plans";

type MemorialViewMode = "classic" | "book";

export default function MemorialPublicView({
  slug,
  initialView = "classic",
  openPrintOptions = false,
  exportMode = false,
}: {
  slug: string;
  initialView?: MemorialViewMode;
  /** Open Print / Save as PDF panel when landing in book view (admin Print tab). */
  openPrintOptions?: boolean;
  /** Render printable leaves for Create PDF from this Kalvettu. */
  exportMode?: boolean;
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
      exportMode={exportMode}
    />
  );
}

function MemorialContent({
  memorial,
  slug,
  initialView,
  openPrintOptions,
  exportMode,
}: {
  memorial: Memorial;
  slug: string;
  initialView: MemorialViewMode;
  openPrintOptions: boolean;
  exportMode: boolean;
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
  const [view, setView] = useState<MemorialViewMode>(
    exportMode ? "book" : initialView
  );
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
  const canGallery = memorialHasFeature(memorial, "photoGallery");
  const canEvents = memorialHasFeature(memorial, "events");
  const canFuneralVideos = memorialHasFeature(memorial, "funeralVideos");
  const canBookPrint = memorialHasFeature(memorial, "bookPrint");
  const canPortraitDecor = memorialHasFeature(memorial, "portraitDecor");
  const canVoiceTribute = memorialHasFeature(memorial, "tributeMediaFull");
  const funeralVideos = canFuneralVideos
    ? memorial.bookConfig?.funeralVideos ?? []
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      {!exportMode && (
      <div className="no-print">
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      </div>
      )}
      {!exportMode && (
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
            frameStyle={canPortraitDecor ? memorial.portraitFrameStyle : "plain"}
            garland={canPortraitDecor ? memorial.portraitGarland : false}
            garlandStyle={canPortraitDecor ? memorial.portraitGarlandStyle : "none"}
            bottomFlowers={
              canPortraitDecor && Boolean(memorial.bookConfig?.portraitBottomFlowers)
            }
            gesturePlacement={memorial.portraitGesturePlacement}
            richDecor={canPortraitDecor ? memorial.portraitRichDecor : false}
          />
        </div>
        <h1 className="font-serif text-2xl font-bold sm:text-4xl">{memorial.fullName}</h1>
        {memorial.tamilName && (
          <div className="mt-2">
            <p className="text-lg text-gold-100 sm:text-xl">{memorial.tamilName}</p>
            <TranslateToEnglish
              source={memorial.tamilName}
              cacheScope={memorialTamilNameScope(memorial.memorialId)}
              className="mt-1"
              label="Show name in English"
              buttonClassName="text-xs font-medium text-gold-200 underline decoration-gold-400/60 underline-offset-2 hover:text-white disabled:opacity-60"
            />
          </div>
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
          {funeralVideos.length > 0 && (
            <a
              href="#service-videos"
              className="inline-block rounded-lg border border-gold-200 bg-maroon-900/20 px-4 py-2.5 text-sm text-white hover:bg-maroon-900/35 sm:px-5"
            >
              {funeralVideos.some((v) => v.kind === "livestream")
                ? "🔴 Live Stream & Videos"
                : "▶ Service Videos"}
            </a>
          )}
        </div>
      </header>
      )}

      {!exportMode && <RememberedWithLoveStats care={care} />}

      <main
        className={`w-full min-w-0 max-w-[100vw] flex-1 overflow-x-hidden ${exportMode ? "px-0 py-0" : "px-4 py-6 sm:px-6 sm:py-12 lg:px-8 xl:px-10"}`}
      >
        {view === "classic" ? (
          <ClassicMemorial
            memorial={memorial}
            family={family}
            photos={canGallery ? photos : []}
            videos={canGallery ? videos : []}
            audios={canGallery ? audios : []}
            funeralVideos={funeralVideos}
            canVoiceTribute={canVoiceTribute}
            tributes={tributes}
            care={care}
            events={canEvents ? events : []}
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
            onFamilyImported={async () => {
              const next = await api.memorials.listPeoplePublic(
                memorial.memorialId
              );
              setFamily(next);
            }}
          />
        ) : (
          <BookMemorial
            memorial={memorial}
            family={family}
            photos={canGallery ? photos : []}
            coverPhotos={bookResolvePhotos}
            videos={canGallery ? videos : []}
            audios={canGallery ? audios : []}
            tributes={tributes}
            care={care}
            events={canEvents ? events : []}
            slug={slug}
            openPrintOptions={canBookPrint && openPrintOptions}
            canBookPrint={canBookPrint}
            exportMode={exportMode}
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
      {!exportMode && (
      <div className="no-print">
        <SiteFooter />
      </div>
      )}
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
  onFamilyImported,
  funeralVideos,
  canVoiceTribute,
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
  onFamilyImported: () => Promise<void> | void;
  funeralVideos: FuneralVideoItem[];
  canVoiceTribute: boolean;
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
      funeralVideos.length > 0
        ? renderCollapsible(
            "videos",
            "service-videos",
            "Funeral Service Live Stream & Videos",
            <div className="space-y-6">
              {funeralVideos.map((vid) => {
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
      <div className="-mx-4 min-w-0 sm:mx-0">
        {family.length > 0 ? (
          <FamilyTreeView memorial={memorial} members={family} />
        ) : (
          <p className="text-sm text-stone-500">
            Family members will appear here when added.
          </p>
        )}
        <ImportConnectedFamilyMember
          memorial={memorial}
          family={family}
          onImported={onFamilyImported}
        />
      </div>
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
                    {ev.description ? (
                      <p className="mt-2 break-words text-sm text-stone-700">
                        {ev.description}
                      </p>
                    ) : null}
                  </Link>
                  {ev.description ? (
                    <TranslateToEnglish
                      source={ev.description}
                      cacheScope={eventDescriptionScope(
                        memorial.memorialId,
                        ev.eventId
                      )}
                      className="mt-1 px-0"
                    />
                  ) : null}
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
          {canVoiceTribute ? (
          <Link
            href={`/memorial/${slug}/contribute?voice=1`}
            className="inline-block w-full rounded-lg border border-maroon-300 bg-white px-6 py-2.5 text-maroon-800 hover:bg-maroon-50 sm:w-auto"
          >
            Voice a new memory
          </Link>
          ) : null}
        </div>
      </div>
    ),
  };

  return (
    <div className="min-w-0 space-y-0">
      {sectionOrder.map((key) => {
        if (key === "media" && !memorialHasFeature(memorial, "photoGallery")) {
          return null;
        }
        if (key === "events" && !memorialHasFeature(memorial, "events")) {
          return null;
        }
        return (
        <div key={key} className="min-w-0">
          {sections[key]}
        </div>
        );
      })}
    </div>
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
      <div className="w-full text-center">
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
