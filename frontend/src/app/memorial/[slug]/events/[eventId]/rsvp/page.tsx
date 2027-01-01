"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { TranslateToEnglish } from "@/components/TranslateToEnglish";
import { eventDescriptionScope } from "@/lib/translation-scope";
import { EventPhotoGallery } from "@/components/EventPhotoGallery";
import { formatDate } from "@/lib/utils";
import { shareEventOnWhatsApp } from "@/lib/whatsapp";
import type { Memorial, MemorialEvent, RSVPStatus } from "@/lib/types";

export default function EventRsvpPage() {
  const { slug, eventId } = useParams<{ slug: string; eventId: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [events, setEvents] = useState<MemorialEvent[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<RSVPStatus>("attending");
  const [guestCount, setGuestCount] = useState("1");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attachPhotos, setAttachPhotos] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(async (m) => {
        setMemorial(m);
        const ev = await api.events.listPublic(m.memorialId);
        setEvents(ev);
      })
      .catch(() => setError("Memorial or event not found"));
  }, [slug]);

  const event = useMemo(() => events.find((e) => e.eventId === eventId) ?? null, [events, eventId]);

  async function handleWhatsAppShare() {
    if (!memorial || !event) return;
    const photos = event.photos ?? [];
    setSharing(true);
    setShareNote(null);
    try {
      const res = await shareEventOnWhatsApp({
        memorialName: memorial.fullName,
        title: event.title,
        date: formatDate(event.date),
        location: event.location,
        rsvpUrl: window.location.href,
        photoUrls: photos.map((p) => p.url),
        attachImages: photos.length > 0 && attachPhotos,
      });
      if (res.note) setShareNote(res.note);
    } finally {
      setSharing(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!memorial || !event) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.events.rsvp(memorial.memorialId, event.eventId, {
        email: email.trim(),
        name: name.trim() || undefined,
        phone: phone.trim() || undefined,
        status,
        guestCount: Number(guestCount || "1"),
        note: note.trim() || undefined,
      });
      setMessage("Thank you. Your RSVP has been recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit RSVP");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6 lg:p-8">
      <Link href={`/memorial/${slug}`} className="text-sm text-maroon-700 underline">← Back to memorial</Link>
      <div className="mt-4">
        <SectionTitle
          title={event ? `RSVP — ${event.title}` : "RSVP"}
          subtitle={event ? `${formatDate(event.date)}${event.location ? ` · ${event.location}` : ""}` : ""}
        />
        {event?.description ? (
          <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-700 shadow-sm">
            <p className="whitespace-pre-wrap">{event.description}</p>
            <TranslateToEnglish
              source={event.description}
              cacheScope={
                memorial
                  ? eventDescriptionScope(memorial.memorialId, event.eventId)
                  : undefined
              }
              className="mt-2"
            />
          </div>
        ) : null}
      </div>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!event && !error ? (
        <p className="mt-6 text-stone-500">Loading event…</p>
      ) : event && memorial ? (
        <>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleWhatsAppShare()}
            disabled={sharing}
            className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
          >
            {sharing ? "Preparing…" : "Share this event on WhatsApp"}
          </button>
          {(event.photos ?? []).length > 0 && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-emerald-900">
              <input
                type="checkbox"
                checked={attachPhotos}
                onChange={(e) => setAttachPhotos(e.target.checked)}
                className="rounded border-emerald-400 text-emerald-700"
              />
              Attach {(event.photos ?? []).length === 1 ? "photo" : `${(event.photos ?? []).length} photos`}
            </label>
          )}
        </div>
        {shareNote && (
          <p className="mt-2 text-xs text-stone-600">{shareNote}</p>
        )}
        {(event.photos ?? []).length > 0 && (
          <div className="mt-6 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
            <EventPhotoGallery
              photos={event.photos}
              size="lg"
              label="Event photos — click to enlarge"
            />
          </div>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
          <label className="block text-sm text-stone-700">Name
            <input value={name} onChange={(e)=>setName(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <label className="block text-sm text-stone-700">Email
            <input required type="email" value={email} onChange={(e)=>setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <label className="block text-sm text-stone-700">Phone
            <input value={phone} onChange={(e)=>setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <label className="block text-sm text-stone-700">RSVP status
            <select value={status} onChange={(e)=>setStatus(e.target.value as RSVPStatus)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2">
              <option value="attending">Attending</option>
              <option value="maybe">Maybe</option>
              <option value="not_attending">Not attending</option>
            </select>
          </label>
          <label className="block text-sm text-stone-700">Number of guests
            <input type="number" min={1} max={50} value={guestCount} onChange={(e)=>setGuestCount(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <label className="block text-sm text-stone-700">Note (optional)
            <textarea rows={3} value={note} onChange={(e)=>setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          {message && <p className="text-sm text-green-700">{message}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-maroon-700 px-5 py-2.5 text-sm text-white disabled:opacity-50 sm:w-auto sm:py-2">{busy ? "Submitting…" : "Submit RSVP"}</button>
        </form>
        </>
      ) : null}
    </div>
  );
}
