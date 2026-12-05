"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { formatDate } from "@/lib/utils";
import { buildEventWhatsAppShare } from "@/lib/whatsapp";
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
  const [shareUrl, setShareUrl] = useState<string | null>(null);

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

  useEffect(() => {
    if (!memorial || !event) {
      setShareUrl(null);
      return;
    }
    setShareUrl(
      buildEventWhatsAppShare({
        memorialName: memorial.fullName,
        title: event.title,
        date: formatDate(event.date),
        location: event.location,
        rsvpUrl: window.location.href,
      })
    );
  }, [memorial, event]);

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
    <div className="mx-auto max-w-2xl p-6 lg:p-8">
      <Link href={`/memorial/${slug}`} className="text-sm text-maroon-700 underline">← Back to memorial</Link>
      <div className="mt-4">
        <SectionTitle
          title={event ? `RSVP — ${event.title}` : "RSVP"}
          subtitle={event ? `${formatDate(event.date)}${event.location ? ` · ${event.location}` : ""}` : ""}
        />
      </div>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!event && !error ? (
        <p className="mt-6 text-stone-500">Loading event…</p>
      ) : event && memorial ? (
        <>
        {shareUrl && (
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm text-emerald-800 underline"
          >
            Share this event on WhatsApp
          </a>
        )}
        {(event.photos ?? []).length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {event.photos.map((photo) => (
              <div
                key={photo.fileKey}
                className="relative h-28 w-28 overflow-hidden rounded-lg border border-stone-200"
              >
                <Image src={photo.url} alt="" fill className="object-cover" unoptimized />
              </div>
            ))}
          </div>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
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
          <button disabled={busy} className="rounded-lg bg-maroon-700 px-5 py-2 text-sm text-white disabled:opacity-50">{busy ? "Submitting…" : "Submit RSVP"}</button>
        </form>
        </>
      ) : null}
    </div>
  );
}
