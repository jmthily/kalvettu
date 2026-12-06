"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { api } from "@/lib/api";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { TributeCard } from "@/components/TributeCard";
import { MediaGallery } from "@/components/MediaGallery";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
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
import { EventPhotoGallery } from "@/components/EventPhotoGallery";
import { MemorialPortraitGestures } from "@/components/MemorialPortraitGestures";

type MemorialViewMode = "classic" | "book";

type BookPage = {
  id: string;
  title: string;
  content: React.ReactNode;
};

const GESTURE_META: Record<CareGestureKind, { label: string; emoji: string }> = {
  candle: { label: "Light a candle", emoji: "🕯️" },
  flowers: { label: "Leave flowers", emoji: "🌸" },
  prayer: { label: "Offer a prayer", emoji: "🙏" },
  incense: { label: "Leave incense", emoji: "🌿" },
};

export default function MemorialPublicView({
  slug,
  initialView = "classic",
}: {
  slug: string;
  initialView?: MemorialViewMode;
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

  return <MemorialContent memorial={memorial} slug={slug} initialView={initialView} />;
}

function MemorialContent({
  memorial,
  slug,
  initialView,
}: {
  memorial: Memorial;
  slug: string;
  initialView: MemorialViewMode;
}) {
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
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
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const t = window.setTimeout(scrollToHash, 60);
    window.addEventListener("hashchange", scrollToHash);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [view]);

  useEffect(() => {
    // Care/Events may 404 on older API deploys — don't let that hide family/tributes/media.
    const settled = <T,>(p: Promise<T>, fallback: T) =>
      p.catch(() => fallback);

    Promise.all([
      settled(api.memorials.listPeoplePublic(memorial.memorialId), []),
      settled(api.tributes.listPublic(memorial.memorialId), []),
      settled(api.media.listPublic(memorial.memorialId), []),
      settled(api.care.listPublic(memorial.memorialId), []),
      settled(api.events.listPublic(memorial.memorialId), []),
    ]).then(([fam, trib, med, careRows, eventRows]) => {
      setFamily(fam);
      setTributes(trib);
      setMedia(med);
      setCare(careRows);
      setEvents(eventRows);
    });
  }, [memorial.memorialId]);

  const photos = media.filter((m) => m.mediaType === "photo" && m.approved);
  const videos = media.filter((m) => m.mediaType === "video" && m.approved);

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      <header className="bg-gradient-to-b from-maroon-800 to-maroon-700 px-4 py-16 text-center text-white">
        <div className="mb-6">
          <MemorialPortraitGestures
            photoUrl={memorial.profilePhotoUrl}
            name={memorial.fullName}
            care={care}
            burstGesture={burstGesture}
            burstNonce={burstKey}
            size={128}
          />
        </div>
        <h1 className="font-serif text-4xl font-bold">{memorial.fullName}</h1>
        {memorial.tamilName && <p className="mt-2 text-xl text-gold-100">{memorial.tamilName}</p>}
        {memorial.knownAs && <p className="mt-1 text-gold-200">Known as {memorial.knownAs}</p>}
        {formatGender(memorial.gender) && (
          <p className="mt-1 text-sm text-gold-200">{formatGender(memorial.gender)}</p>
        )}
        <p className="mt-3 text-gold-100">{formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}</p>
        {memorial.village && <p className="mt-1 text-sm text-gold-200">{memorial.village}</p>}
        <div className="mt-6">
          <Link
            href={
              view === "classic"
                ? `/memorial/${slug}?view=book`
                : `/memorial/${slug}`
            }
            scroll={false}
            className="inline-block rounded-lg border border-gold-200 bg-maroon-900/20 px-5 py-2.5 text-sm text-white hover:bg-maroon-900/35"
          >
            {view === "classic" ? "📖 View as book" : "↩ Back to classic view"}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl flex-1 px-4 py-12">
        {view === "classic" ? (
          <ClassicMemorial
            memorial={memorial}
            family={family}
            photos={photos}
            videos={videos}
            tributes={tributes}
            care={care}
            events={events}
            slug={slug}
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
            videos={videos}
            tributes={tributes}
            care={care}
            events={events}
            slug={slug}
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
      <SiteFooter />
    </div>
  );
}

function ClassicMemorial({
  memorial,
  family,
  photos,
  videos,
  tributes,
  care,
  events,
  slug,
  onCareCreated,
}: {
  memorial: Memorial;
  family: FamilyMember[];
  photos: MediaItem[];
  videos: MediaItem[];
  tributes: Tribute[];
  care: CareGesture[];
  events: MemorialEvent[];
  slug: string;
  onCareCreated: (entry: CareGesture) => void;
}) {
  return (
    <>
      <section id="biography" className="mb-10 scroll-mt-24">
        {memorial.biography || memorial.lifeHistory ? (
          <>
            {memorial.biography && (
              <>
                <SectionTitle title="Biography" />
                <p className="leading-relaxed text-stone-700">{memorial.biography}</p>
              </>
            )}
            {memorial.lifeHistory && (
              <div className={memorial.biography ? "mt-8" : ""}>
                <SectionTitle title="Life History" />
                <p className="whitespace-pre-wrap leading-relaxed text-stone-700">{memorial.lifeHistory}</p>
              </div>
            )}
          </>
        ) : (
          <>
            <SectionTitle title="Biography" />
            <p className="text-sm text-stone-500">Biography will appear here when the family adds it.</p>
          </>
        )}
      </section>

      <section id="family" className="mb-10 scroll-mt-24">
        <SectionTitle title="Family Tree" />
        {family.length > 0 ? (
          <FamilyTreeView memorial={memorial} members={family} />
        ) : (
          <p className="text-sm text-stone-500">Family members will appear here when added.</p>
        )}
      </section>

      <section id="gallery" className="mb-10 scroll-mt-24">
        <SectionTitle title="Photos" />
        {photos.length > 0 ? (
          <MediaGallery items={photos} />
        ) : (
          <p className="text-sm text-stone-500">No photos published yet.</p>
        )}
        {videos.length > 0 && (
          <div className="mt-10">
            <SectionTitle title="Videos" />
            <MediaGallery items={videos} />
          </div>
        )}
      </section>

      <section id="events" className="mb-10 scroll-mt-24">
        <SectionTitle title="Events & RSVP" />
        {events.length > 0 ? (
          <div className="space-y-3">
            {events.map((ev) => {
              const rsvpPath = `/memorial/${slug}/events/${ev.eventId}/rsvp`;
              return (
                <div key={ev.eventId} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                  <Link href={rsvpPath} className="block">
                    <p className="font-medium text-maroon-800 hover:underline">{ev.title}</p>
                    <p className="text-sm text-stone-600">{formatDate(ev.date)}{ev.startTime ? ` · ${ev.startTime}` : ""}</p>
                    {ev.location && <p className="text-sm text-stone-500">{ev.location}</p>}
                  </Link>
                  <div className="mt-3">
                    <EventPhotoGallery photos={ev.photos} size="md" />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <Link href={rsvpPath} className="text-sm text-maroon-700 underline">View event &amp; RSVP</Link>
                    <button
                      type="button"
                      className="text-sm text-emerald-800 underline"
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
          <p className="text-sm text-stone-500">No remembrance events listed yet.</p>
        )}
      </section>

      <section id="care" className="mb-10 scroll-mt-24">
        <SectionTitle title="Care & Remembrance" />
        <CarePanel memorialId={memorial.memorialId} care={care} onCreated={onCareCreated} compact={false} />
      </section>

      <section id="tributes" className="mb-10 scroll-mt-24 space-y-4">
        <SectionTitle title="Tribute Wall" />
        {tributes.length > 0 ? (
          tributes.map((t) => <TributeCard key={t.tributeId} tribute={t} />)
        ) : (
          <p className="text-sm text-stone-500">No tributes published yet. Be the first to share a memory.</p>
        )}
      </section>

      <section className="rounded-xl border border-maroon-200 bg-maroon-50 p-8 text-center">
        <h3 className="font-serif text-xl text-maroon-800">Share your memory</h3>
        <p className="mt-2 text-sm text-stone-600">
          Family and friends can leave a tribute — no account needed. Tributes appear after the family admin approves them.
        </p>
        <Link
          href={`/memorial/${slug}/contribute`}
          className="mt-4 inline-block rounded-lg bg-maroon-700 px-6 py-2.5 text-white hover:bg-maroon-800"
        >
          Add a tribute
        </Link>
      </section>
    </>
  );
}

function BookMemorial({
  memorial,
  family,
  photos,
  videos,
  tributes,
  care,
  events,
  slug,
  onCareCreated,
}: {
  memorial: Memorial;
  family: FamilyMember[];
  photos: MediaItem[];
  videos: MediaItem[];
  tributes: Tribute[];
  care: CareGesture[];
  events: MemorialEvent[];
  slug: string;
  onCareCreated: (entry: CareGesture) => void;
}) {
  const pages = useMemo<BookPage[]>(() => {
    const result: BookPage[] = [];

    result.push({
      id: "cover",
      title: "Cover",
      content: (
        <div className="space-y-3 text-center">
          <p className="text-sm uppercase tracking-widest text-stone-500">In loving memory</p>
          <h2 className="font-serif text-3xl text-maroon-800">{memorial.fullName}</h2>
          {memorial.tamilName && <p className="text-lg text-stone-700">{memorial.tamilName}</p>}
          <p className="text-stone-600">{formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}</p>
          {memorial.village && <p className="text-sm text-stone-500">{memorial.village}</p>}
        </div>
      ),
    });

    if (memorial.biography || memorial.lifeHistory) {
      result.push({
        id: "bio",
        title: "Biography",
        content: (
          <div className="space-y-6">
            {memorial.biography && <p className="leading-relaxed text-stone-700">{memorial.biography}</p>}
            {memorial.lifeHistory && <p className="whitespace-pre-wrap leading-relaxed text-stone-700">{memorial.lifeHistory}</p>}
          </div>
        ),
      });
    }

    if (family.length > 0) {
      result.push({
        id: "family",
        title: "Family",
        content: <FamilyTreeView memorial={memorial} members={family} />, 
      });
    }

    if (photos.length > 0 || videos.length > 0) {
      result.push({
        id: "gallery",
        title: "Photos & Videos",
        content: (
          <div className="space-y-8">
            {photos.length > 0 && <MediaGallery items={photos} />}
            {videos.length > 0 && <MediaGallery items={videos} />}
          </div>
        ),
      });
    }


    if (events.length > 0) {
      result.push({
        id: "events",
        title: "Events & RSVP",
        content: (
          <div className="space-y-3">
            {events.map((ev) => {
              const rsvpPath = `/memorial/${slug}/events/${ev.eventId}/rsvp`;
              return (
                <div key={ev.eventId} className="rounded-xl border border-stone-200 bg-white p-4">
                  <Link href={rsvpPath} className="block">
                    <p className="font-medium text-maroon-800 hover:underline">{ev.title}</p>
                    <p className="text-sm text-stone-600">{formatDate(ev.date)}{ev.startTime ? ` · ${ev.startTime}` : ""}</p>
                    {ev.location && <p className="text-sm text-stone-500">{ev.location}</p>}
                  </Link>
                  <div className="mt-3">
                    <EventPhotoGallery photos={ev.photos} size="md" />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <Link href={rsvpPath} className="text-sm text-maroon-700 underline">View event &amp; RSVP</Link>
                    <button
                      type="button"
                      className="text-sm text-emerald-800 underline"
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
        ),
      });
    }

    if (tributes.length > 0) {
      result.push({
        id: "tributes",
        title: "Tributes",
        content: (
          <div className="space-y-4">
            {tributes.map((t) => (
              <TributeCard key={t.tributeId} tribute={t} />
            ))}
          </div>
        ),
      });
    }

    result.push({
      id: "care",
      title: "Care & Remembrance",
      content: (
        <CarePanel memorialId={memorial.memorialId} care={care} onCreated={onCareCreated} compact />
      ),
    });

    result.push({
      id: "share",
      title: "Share Memory",
      content: (
        <div className="rounded-xl border border-maroon-200 bg-maroon-50 p-6 text-center">
          <p className="text-sm text-stone-700">Add a tribute and memory for this memorial page.</p>
          <Link
            href={`/memorial/${slug}/contribute`}
            className="mt-4 inline-block rounded-lg bg-maroon-700 px-5 py-2 text-sm text-white hover:bg-maroon-800"
          >
            Add a tribute
          </Link>
        </div>
      ),
    });

    return result;
  }, [care, events, family, memorial, onCareCreated, photos, slug, tributes, videos]);

  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [pages.length]);

  const current = pages[page];

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center justify-between text-sm text-stone-600">
        <span>
          Page {page + 1} of {pages.length}
        </span>
        <span>{current.title}</span>
      </div>
      <article className="min-h-[28rem] rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="mb-6 font-serif text-2xl text-maroon-800">{current.title}</h2>
        {current.content}
      </article>
      <div className="mt-4 flex justify-between">
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 disabled:opacity-40"
        >
          ← Previous
        </button>
        <button
          type="button"
          onClick={() => setPage((p) => Math.min(pages.length - 1, p + 1))}
          disabled={page === pages.length - 1}
          className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white disabled:opacity-40"
        >
          Next →
        </button>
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
  const [gesture, setGesture] = useState<CareGestureKind>("candle");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const row = await api.care.create(memorialId, {
        gesture,
        name: name.trim() || undefined,
        note: note.trim() || undefined,
      });
      onCreated(row);
      setName("");
      setNote("");
      setMessage(
        "Thank you — your gesture appears on the memorial portrait above."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit remembrance");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={submit} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <p className="text-sm text-stone-600">
          Leave a quiet gesture of care — it will animate onto the memorial portrait above.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {(Object.keys(GESTURE_META) as CareGestureKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setGesture(kind)}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${
                gesture === kind
                  ? "border-maroon-300 bg-maroon-50 text-maroon-800"
                  : "border-stone-200 bg-white text-stone-700"
              }`}
            >
              {GESTURE_META[kind].emoji} {GESTURE_META[kind].label}
            </button>
          ))}
        </div>
        <div className="mt-4">
          <FormInput
            label="Your name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
          />
        </div>
        <div className="mt-3">
          <TextAreaInput
            label="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={280}
            rows={compact ? 3 : 4}
          />
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        {message && <p className="mt-2 text-sm text-green-700">{message}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-4 rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {busy ? "Saving…" : "Leave this gesture"}
        </button>
      </form>

      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h4 className="font-serif text-lg text-maroon-800">Recent gestures</h4>
        {care.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">No gestures yet. Be the first to leave one.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {care.slice(0, compact ? 6 : 10).map((entry) => (
              <li key={entry.careId} className="rounded-lg border border-stone-100 bg-stone-50 p-3">
                <p className="text-sm font-medium text-maroon-800">
                  {GESTURE_META[entry.gesture].emoji} {GESTURE_META[entry.gesture].label}
                </p>
                <p className="text-xs text-stone-500">
                  {entry.name?.trim() || "Anonymous"} • {formatDate(entry.createdAt)}
                </p>
                {entry.note && <p className="mt-1 text-sm text-stone-700">{entry.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
