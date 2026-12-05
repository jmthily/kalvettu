"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { formatDate } from "@/lib/utils";
import { fileExtension } from "@/lib/file-hash";
import { buildEventWhatsAppShare } from "@/lib/whatsapp";
import { downloadRsvpCsv } from "@/lib/rsvp-csv";
import type { EventType, Memorial, MemorialEvent } from "@/lib/types";

const MAX_EVENT_PHOTOS = 8;

const EVENT_TEMPLATES: { type: EventType; title: string }[] = [
  { type: "day_31", title: "31st Day Remembrance" },
  { type: "death_anniversary", title: "Death Anniversary" },
  { type: "birthday_remembrance", title: "Birthday Remembrance" },
  { type: "custom", title: "Custom Memorial Event" },
];

const empty = {
  eventType: "day_31" as EventType,
  title: "31st Day Remembrance",
  date: "",
  startTime: "",
  endTime: "",
  location: "",
  description: "",
  reminderNote: "",
  guestEmails: "",
  importantGuestEmails: "",
  autoRemindersEnabled: true,
};

function splitEmails(input: string): string[] {
  return input
    .split(/[\n,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}

export default function MemorialEventsPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [events, setEvents] = useState<MemorialEvent[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, ev] = await Promise.all([api.memorials.get(id), api.events.list(id)]);
      setMemorial(m);
      setEvents(ev);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load events");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const sorted = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  function rsvpUrl(eventId: string) {
    if (typeof window === "undefined" || !memorial?.slug) return "";
    return `${window.location.origin}/memorial/${memorial.slug}/events/${eventId}/rsvp`;
  }

  function openWhatsApp(ev: MemorialEvent) {
    if (!memorial) return;
    const url = buildEventWhatsAppShare({
      memorialName: memorial.fullName,
      title: ev.title,
      date: formatDate(ev.date),
      location: ev.location,
      rsvpUrl: rsvpUrl(ev.eventId),
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        eventType: form.eventType,
        title: form.title.trim(),
        date: form.date,
        startTime: form.startTime || undefined,
        endTime: form.endTime || undefined,
        location: form.location.trim() || undefined,
        description: form.description.trim() || undefined,
        reminderNote: form.reminderNote.trim() || undefined,
        guestEmails: splitEmails(form.guestEmails),
        importantGuestEmails: splitEmails(form.importantGuestEmails),
        autoRemindersEnabled: form.autoRemindersEnabled,
      };
      if (editing) await api.events.update(id, editing, payload);
      else await api.events.create(id, payload);
      setForm(empty);
      setEditing(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save event");
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent(eventId: string) {
    if (!window.confirm("Delete this event?")) return;
    setError(null);
    try {
      await api.events.remove(id, eventId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete event");
    }
  }

  async function sendReminder(event: MemorialEvent) {
    setSendingId(event.eventId);
    setError(null);
    try {
      const res = await api.events.sendReminder(id, event.eventId);
      alert(`Reminder sent to ${res.sent} recipient(s).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send reminder");
    } finally {
      setSendingId(null);
    }
  }

  function startEdit(event: MemorialEvent) {
    setEditing(event.eventId);
    setForm({
      eventType: event.eventType,
      title: event.title,
      date: event.date,
      startTime: event.startTime ?? "",
      endTime: event.endTime ?? "",
      location: event.location ?? "",
      description: event.description ?? "",
      reminderNote: event.reminderNote ?? "",
      guestEmails: (event.guestEmails ?? []).join("\n"),
      importantGuestEmails: (event.importantGuestEmails ?? []).join("\n"),
      autoRemindersEnabled: event.autoRemindersEnabled !== false,
    });
  }

  async function uploadPhoto(eventId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingId(eventId);
    setError(null);
    try {
      const ext = fileExtension(file.name);
      const { fileKey, uploadUrl } = await api.events.presignPhoto(id, eventId, {
        contentType: file.type || "image/jpeg",
        fileSize: file.size,
        fileExtension: ext,
      });
      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/jpeg" },
      });
      if (!put.ok) throw new Error("Upload to storage failed");
      await api.events.confirmPhoto(id, eventId, { fileKey });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload event photo");
    } finally {
      setUploadingId(null);
      e.target.value = "";
    }
  }

  async function removePhoto(eventId: string, fileKey: string) {
    if (!window.confirm("Remove this event photo?")) return;
    setError(null);
    try {
      await api.events.removePhoto(id, eventId, { fileKey });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove photo");
    }
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <Link href="/dashboard/memorials" className="text-sm text-maroon-700 underline">
          ← Back to memorials
        </Link>
      </div>

      <MemorialAdminTabs memorialId={id} active="events" />

      <SectionTitle
        title={memorial ? `Events — ${memorial.fullName}` : "Events"}
        subtitle="Create remembrance events, collect RSVPs, auto-reminders (7 days + 1 day), WhatsApp share, and CSV export"
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <form onSubmit={submit} className="mt-6 space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="font-serif text-lg text-maroon-800">{editing ? "Edit event" : "New event"}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-stone-700">
            Event template
            <select
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              value={form.eventType}
              onChange={(e) => {
                const type = e.target.value as EventType;
                const tmpl = EVENT_TEMPLATES.find((x) => x.type === type);
                setForm((prev) => ({ ...prev, eventType: type, title: tmpl?.title ?? prev.title }));
              }}
            >
              {EVENT_TEMPLATES.map((t) => (
                <option key={t.type} value={t.type}>{t.title}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-stone-700">
            Date
            <input type="date" required className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.date} onChange={(e)=>setForm({...form,date:e.target.value})} />
          </label>
        </div>
        <label className="text-sm text-stone-700 block">
          Title
          <input required className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-stone-700">
            Start time
            <input type="time" className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.startTime} onChange={(e)=>setForm({...form,startTime:e.target.value})} />
          </label>
          <label className="text-sm text-stone-700">
            End time
            <input type="time" className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.endTime} onChange={(e)=>setForm({...form,endTime:e.target.value})} />
          </label>
        </div>
        <label className="text-sm text-stone-700 block">
          Location
          <input className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.location} onChange={(e)=>setForm({...form,location:e.target.value})} />
        </label>
        <label className="text-sm text-stone-700 block">
          Description
          <textarea rows={3} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} />
        </label>
        <label className="text-sm text-stone-700 block">
          Reminder note (optional)
          <textarea rows={2} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.reminderNote} onChange={(e)=>setForm({...form,reminderNote:e.target.value})} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-stone-700 block">
            Guest emails (one per line)
            <textarea rows={4} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.guestEmails} onChange={(e)=>setForm({...form,guestEmails:e.target.value})} />
          </label>
          <label className="text-sm text-stone-700 block">
            Important guest emails (one per line)
            <textarea rows={4} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" value={form.importantGuestEmails} onChange={(e)=>setForm({...form,importantGuestEmails:e.target.value})} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={form.autoRemindersEnabled}
            onChange={(e) => setForm({ ...form, autoRemindersEnabled: e.target.checked })}
          />
          Auto email reminders (7 days and 1 day before)
        </label>
        <div className="flex gap-2">
          <button disabled={busy} type="submit" className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Saving…" : editing ? "Save event" : "Create event"}</button>
          {editing && (
            <button type="button" onClick={() => { setEditing(null); setForm(empty); }} className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700">Cancel</button>
          )}
        </div>
      </form>

      <div className="mt-8 space-y-4">
        {sorted.length === 0 ? (
          <p className="text-sm text-stone-500">No events yet.</p>
        ) : (
          sorted.map((ev) => (
            <div key={ev.eventId} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="font-serif text-lg text-maroon-800">{ev.title}</h4>
                  <p className="text-sm text-stone-600">{formatDate(ev.date)}{ev.startTime ? ` · ${ev.startTime}` : ""}</p>
                  {ev.location && <p className="text-sm text-stone-500">{ev.location}</p>}
                  <p className="mt-1 text-xs text-stone-500">
                    Auto-reminders: {ev.autoRemindersEnabled === false ? "off" : "on"}
                    {ev.remindersSent?.day7 ? " · 7-day sent" : ""}
                    {ev.remindersSent?.day1 ? " · 1-day sent" : ""}
                  </p>
                </div>
                <div className="text-xs text-stone-500">{ev.rsvps.length} RSVP(s)</div>
              </div>
              {ev.description && <p className="mt-3 text-sm text-stone-700">{ev.description}</p>}
              <div className="mt-4">
                <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                  Photos ({(ev.photos ?? []).length}/{MAX_EVENT_PHOTOS})
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {(ev.photos ?? []).map((photo) => (
                    <div key={photo.fileKey} className="relative h-24 w-24 overflow-hidden rounded-lg border border-stone-200">
                      <Image
                        src={photo.url}
                        alt=""
                        fill
                        className="object-cover"
                        unoptimized
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(ev.eventId, photo.fileKey)}
                        className="absolute right-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {(ev.photos ?? []).length < MAX_EVENT_PHOTOS && (
                    <label className="flex h-24 w-24 cursor-pointer items-center justify-center rounded-lg border border-dashed border-stone-300 text-center text-xs text-stone-600 hover:border-maroon-400 hover:text-maroon-700">
                      {uploadingId === ev.eventId ? "Uploading…" : "Add photo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        disabled={uploadingId === ev.eventId}
                        onChange={(e) => uploadPhoto(ev.eventId, e)}
                      />
                    </label>
                  )}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => startEdit(ev)} className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700">Edit</button>
                <button type="button" onClick={() => sendReminder(ev)} disabled={sendingId===ev.eventId} className="rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white disabled:opacity-50">{sendingId===ev.eventId ? "Sending…" : "Send reminder"}</button>
                <button type="button" onClick={() => openWhatsApp(ev)} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-sm text-emerald-800">Share on WhatsApp</button>
                <button type="button" onClick={() => downloadRsvpCsv(ev)} disabled={ev.rsvps.length===0} className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 disabled:opacity-40">Export RSVPs CSV</button>
                <button type="button" onClick={() => removeEvent(ev.eventId)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700">Delete</button>
                <Link href={`/memorial/${memorial?.slug ?? ""}/events/${ev.eventId}/rsvp`} className="rounded-lg border border-gold-300 px-3 py-1.5 text-sm text-gold-800">Public RSVP link</Link>
              </div>
              {ev.rsvps.length > 0 && (
                <div className="mt-4 border-t border-stone-100 pt-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-stone-500">RSVPs</p>
                  <ul className="mt-2 space-y-1 text-sm text-stone-700">
                    {ev.rsvps.slice(0, 8).map((r) => (
                      <li key={r.email}>{r.name || r.email} — {r.status}{r.guestCount ? ` (${r.guestCount})` : ""}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
