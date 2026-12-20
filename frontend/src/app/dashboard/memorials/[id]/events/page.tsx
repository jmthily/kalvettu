"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanFeatureGate } from "@/components/PlanFeatureGate";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import { formatDate } from "@/lib/utils";
import { fileExtension } from "@/lib/file-hash";
import { shareEventOnWhatsApp } from "@/lib/whatsapp";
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
  venueSignInEnabled: false,
  venueLat: "",
  venueLng: "",
  venueRadiusMeters: "300",
  venueKnownToOptions: "",
};

function splitNames(input: string): string[] {
  return input
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function downloadVenueSignInsCsv(ev: MemorialEvent) {
  const rows = ev.venueSignIns ?? [];
  if (rows.length === 0) return;
  const esc = (v?: string | number) => {
    const s = v == null ? "" : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = ["Name", "Known To", "Email", "Address", "Phone", "Signed In At", "Distance (m)"].join(",");
  const body = rows.map((r) =>
    [
      esc(r.name),
      esc(r.knownTo),
      esc(r.email),
      esc(r.address),
      esc(r.phone),
      esc(r.signedInAt),
      esc(r.distanceMeters),
    ].join(",")
  );
  const blob = new Blob([[header, ...body].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-venue-signins.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function splitEmails(input: string): string[] {
  return input
    .split(/[\n,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}

/** Browsers may send HH:MM:SS — API accepts up to 8 chars; normalize to HH:MM. */
function normalizeTime(value: string): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(v);
  if (!m) return v.slice(0, 8);
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

export default function MemorialEventsPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [eventFeatures, setEventFeatures] = useState<string[]>([]);
  const [events, setEvents] = useState<MemorialEvent[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
  const [lightbox, setLightbox] = useState<{
    photos: { src: string }[];
    index: number;
  } | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const pendingInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [m, ev, ent] = await Promise.all([
        api.memorials.get(id),
        api.events.list(id),
        api.billing.entitlements(id).catch(() => null),
      ]);
      setMemorial(m);
      setEvents(ev);
      const features = Array.isArray(ent?.features)
        ? (ent.features as string[])
        : [];
      setEventFeatures(features);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load events");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (eventFeatures.includes("events") || eventFeatures.length === 0) return;
    const allowed = EVENT_TEMPLATES.filter((t) => {
      if (t.type === "day_31") return eventFeatures.includes("day31Invitation");
      if (t.type === "death_anniversary")
        return eventFeatures.includes("anniversaryInvitation");
      return false;
    });
    if (allowed.length === 0) return;
    if (!allowed.some((t) => t.type === form.eventType)) {
      setForm((prev) => ({
        ...prev,
        eventType: allowed[0].type,
        title: allowed[0].title,
      }));
    }
  }, [eventFeatures, form.eventType]);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [error]);

  const sorted = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  function rsvpUrl(eventId: string) {
    if (typeof window === "undefined" || !memorial?.slug) return "";
    return `${window.location.origin}/memorial/${memorial.slug}/events/${eventId}/rsvp`;
  }

  const [attachWhatsAppImages, setAttachWhatsAppImages] = useState<Record<string, boolean>>({});
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [qrEvent, setQrEvent] = useState<MemorialEvent | null>(null);
  const [capturingLoc, setCapturingLoc] = useState(false);

  function venueCheckInUrl(ev: MemorialEvent) {
    if (typeof window === "undefined" || !memorial?.slug || !ev.venueSignInToken) return "";
    return `${window.location.origin}/memorial/${memorial.slug}/events/${ev.eventId}/checkin?token=${encodeURIComponent(ev.venueSignInToken)}`;
  }

  function captureCurrentVenueLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    setCapturingLoc(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          venueLat: pos.coords.latitude.toFixed(6),
          venueLng: pos.coords.longitude.toFixed(6),
        }));
        setCapturingLoc(false);
        setMessage("Captured current venue GPS coordinates.");
      },
      () => {
        setCapturingLoc(false);
        setError("Could not capture location. Please allow location access or paste coordinates from Google Maps.");
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  async function openWhatsApp(ev: MemorialEvent) {
    if (!memorial) return;
    const photos = ev.photos ?? [];
    const attachImages = photos.length > 0 && (attachWhatsAppImages[ev.eventId] ?? true);
    setSharingId(ev.eventId);
    setMessage(null);
    try {
      const res = await shareEventOnWhatsApp({
        memorialName: memorial.fullName,
        title: ev.title,
        date: formatDate(ev.date),
        location: ev.location,
        rsvpUrl: rsvpUrl(ev.eventId),
        photoUrls: photos.map((p) => p.url),
        attachImages,
      });
      if (res.note) setMessage(res.note);
    } finally {
      setSharingId(null);
    }
  }

  function normalizeImageContentType(file: File): string {
    const raw = (file.type || "").toLowerCase();
    if (raw === "image/jpg" || raw === "image/pjpeg" || !raw) return "image/jpeg";
    return raw;
  }

  async function uploadFileToEvent(eventId: string, file: File) {
    const ext = fileExtension(file.name);
    const contentType = normalizeImageContentType(file);
    const { fileKey, uploadUrl } = await api.events.presignPhoto(id, eventId, {
      contentType,
      fileSize: file.size,
      fileExtension: ext === "jpeg" ? "jpg" : ext,
    });
    let put: Response;
    try {
      put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      throw new Error(
        /load failed|failed to fetch|networkerror/i.test(raw)
          ? `Could not reach photo storage (S3). Check bucket CORS allows PUT from ${typeof window !== "undefined" ? window.location.origin : "this site"}.`
          : raw || "Upload to storage failed"
      );
    }
    if (!put.ok) {
      const body = await put.text().catch(() => "");
      const denied = /AccessDenied|not authorized|ExplicitDeny/i.test(body);
      throw new Error(
        denied
          ? "S3 AccessDenied: local AWS user cannot PutObject on kalvettu-media-prod. Grant s3:PutObject on that bucket (or use credentials that can)."
          : `Upload to storage failed (${put.status}). ${body.slice(0, 180)}`
      );
    }
    return api.events.confirmPhoto(id, eventId, { fileKey });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);

    // Prefer FormData so the native date control is read even if React state lagged.
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get("title") || form.title).trim();
    const date = String(fd.get("date") || form.date).trim();
    const startTime = normalizeTime(String(fd.get("startTime") || form.startTime));
    const endTime = normalizeTime(String(fd.get("endTime") || form.endTime));
    const location = String(fd.get("location") || form.location).trim();
    const description = String(fd.get("description") || form.description).trim();
    const reminderNote = String(fd.get("reminderNote") || form.reminderNote).trim();

    if (!title) {
      setError("Please enter an event title.");
      setBusy(false);
      return;
    }
    // Past dates are allowed (anniversaries, 31st day, etc.).
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Please choose an event date using the date picker (past dates are fine).");
      setBusy(false);
      return;
    }

    try {
      const payload = {
        eventType: form.eventType,
        title,
        date,
        startTime,
        endTime,
        location: location || undefined,
        description: description || undefined,
        reminderNote: reminderNote || undefined,
        guestEmails: splitEmails(form.guestEmails),
        importantGuestEmails: splitEmails(form.importantGuestEmails),
        autoRemindersEnabled: form.autoRemindersEnabled,
        venueSignInEnabled: form.venueSignInEnabled,
        venueLat: form.venueLat.trim() ? Number(form.venueLat) : undefined,
        venueLng: form.venueLng.trim() ? Number(form.venueLng) : undefined,
        venueRadiusMeters: form.venueRadiusMeters.trim()
          ? Math.max(30, Math.min(5000, Number(form.venueRadiusMeters)))
          : 300,
        venueKnownToOptions: splitNames(form.venueKnownToOptions),
      };

      let saved: MemorialEvent;
      if (editing) {
        saved = await api.events.update(id, editing, payload);
      } else {
        saved = await api.events.create(id, payload);
      }

      // Keep local list usable even if a later reload fails.
      setEvents((prev) => {
        const without = prev.filter((x) => x.eventId !== saved.eventId);
        return [...without, { ...saved, photos: saved.photos ?? [], rsvps: saved.rsvps ?? [] }];
      });

      const files = pendingPhotos.slice(0, MAX_EVENT_PHOTOS);
      let photoErrors = 0;
      for (const file of files) {
        try {
          await uploadFileToEvent(saved.eventId, file);
        } catch {
          photoErrors += 1;
        }
      }

      setForm(empty);
      setEditing(null);
      setPendingPhotos([]);
      if (pendingInputRef.current) pendingInputRef.current.value = "";

      try {
        await load();
      } catch {
        // Already merged `saved` above.
      }

      if (photoErrors > 0) {
        setError(
          `Event saved, but ${photoErrors} photo(s) failed to upload. You can add them from the event card below.`
        );
        setMessage(null);
      } else {
        setMessage(
          editing
            ? "Event updated."
            : files.length > 0
              ? `Event created with ${files.length} photo(s).`
              : "Event created. Add photos on the event card below if you like."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save event");
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent(eventId: string) {
    if (!window.confirm("Delete this event?")) return;
    setError(null);
    setMessage(null);
    try {
      await api.events.remove(id, eventId);
      setEvents((prev) => prev.filter((x) => x.eventId !== eventId));
      setMessage("Event deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete event");
    }
  }

  async function sendReminder(event: MemorialEvent) {
    setSendingId(event.eventId);
    setError(null);
    try {
      const res = await api.events.sendReminder(id, event.eventId);
      setMessage(`Reminder sent to ${res.sent} recipient(s).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send reminder");
    } finally {
      setSendingId(null);
    }
  }

  function startEdit(event: MemorialEvent) {
    setEditing(event.eventId);
    setPendingPhotos([]);
    setError(null);
    setMessage(null);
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
      venueSignInEnabled: Boolean(event.venueSignInEnabled),
      venueLat: event.venueLat != null ? String(event.venueLat) : "",
      venueLng: event.venueLng != null ? String(event.venueLng) : "",
      venueRadiusMeters: String(event.venueRadiusMeters ?? 300),
      venueKnownToOptions: (event.venueKnownToOptions ?? []).join(", "),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function onPickPending(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length === 0) return;
    setPendingPhotos((prev) => {
      const next = [...prev, ...files];
      return next.slice(0, MAX_EVENT_PHOTOS);
    });
    e.target.value = "";
  }

  async function uploadPhoto(eventId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingId(eventId);
    setError(null);
    setMessage(null);
    try {
      await uploadFileToEvent(eventId, file);
      setMessage("Photo added.");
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
      setMessage("Photo removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove photo");
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <Link href="/dashboard/memorials" className="text-sm text-maroon-700 underline">
          ← Back to memorials
        </Link>
      </div>

      <MemorialAdminTabs memorialId={id} active="events" plan={memorial?.plan} />

      <SectionTitle
        title={memorial ? `Events — ${memorial.fullName}` : "Events"}
        subtitle="Create remembrance events, attach photos, collect RSVPs, auto-reminders, WhatsApp share, and CSV export"
      />

      <PlanFeatureGate
        memorialId={id}
        plan={memorial?.plan}
        ready={Boolean(memorial)}
        feature="events"
        unlocked={
          eventFeatures.includes("events") ||
          eventFeatures.includes("day31Invitation") ||
          eventFeatures.includes("anniversaryInvitation")
        }
        title="Events need a higher plan"
      >
      {error && (
        <p ref={errorRef} className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800" role="status">
          {message}
        </p>
      )}

      <form onSubmit={submit} className="mt-6 space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm" noValidate>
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
              {EVENT_TEMPLATES.filter((t) => {
                if (eventFeatures.includes("events") || eventFeatures.length === 0)
                  return true;
                if (t.type === "day_31")
                  return eventFeatures.includes("day31Invitation");
                if (t.type === "death_anniversary")
                  return eventFeatures.includes("anniversaryInvitation");
                return false;
              }).map((t) => (
                <option key={t.type} value={t.type}>{t.title}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-stone-700">
            Date
            <input
              type="date"
              name="date"
              required
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              value={form.date}
              onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
            />
            <span className="mt-1 block text-xs text-stone-500">
              Past dates are allowed (e.g. 31st day or anniversary already held).
              {form.date ? ` Selected: ${form.date}` : ""}
            </span>
          </label>
        </div>
        <label className="text-sm text-stone-700 block">
          Title
          <input
            name="title"
            required
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-stone-700">
            Start time
            <input
              type="time"
              name="startTime"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              value={form.startTime}
              onChange={(e) => setForm((prev) => ({ ...prev, startTime: e.target.value }))}
            />
          </label>
          <label className="text-sm text-stone-700">
            End time
            <input
              type="time"
              name="endTime"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              value={form.endTime}
              onChange={(e) => setForm((prev) => ({ ...prev, endTime: e.target.value }))}
            />
          </label>
        </div>
        <label className="text-sm text-stone-700 block">
          Location
          <input
            name="location"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={form.location}
            onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
          />
        </label>
        <label className="text-sm text-stone-700 block">
          Description
          <textarea
            name="description"
            rows={3}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          />
        </label>
        <label className="text-sm text-stone-700 block">
          Reminder note (optional)
          <textarea
            name="reminderNote"
            rows={2}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={form.reminderNote}
            onChange={(e) => setForm((prev) => ({ ...prev, reminderNote: e.target.value }))}
          />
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

        <div className="rounded-lg border border-dashed border-stone-300 bg-stone-50/80 p-4">
          <p className="text-sm font-medium text-stone-700">
            Photos ({pendingPhotos.length}/{MAX_EVENT_PHOTOS})
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Choose photos now — they upload right after the event is saved.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {pendingPhotos.map((file, i) => (
              <div
                key={`${file.name}-${i}`}
                className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-700"
              >
                <span className="max-w-[10rem] truncate">{file.name}</span>
                <button
                  type="button"
                  className="text-red-600 underline"
                  onClick={() =>
                    setPendingPhotos((prev) => prev.filter((_, idx) => idx !== i))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          {pendingPhotos.length < MAX_EVENT_PHOTOS && (
            <label className="mt-3 inline-flex cursor-pointer items-center rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800">
              Add photos
              <input
                ref={pendingInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={onPickPending}
              />
            </label>
          )}
        </div>

        <div className="rounded-lg border border-stone-200 bg-cream-50/70 p-4 space-y-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-maroon-900">
            <input
              type="checkbox"
              checked={form.venueSignInEnabled}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, venueSignInEnabled: e.target.checked }))
              }
              className="rounded border-stone-300 text-maroon-700"
            />
            Enable venue-only QR Sign-In (e.g. for final rites attendance)
          </label>
          <p className="text-xs text-stone-600">
            Generates a QR code attendees scan at the venue to record their name, who they know, and optional email/address for future ritual invitations. Set the venue GPS coordinates so the QR code only works on site.
          </p>
          {form.venueSignInEnabled && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="block text-xs text-stone-700">
                  Venue Latitude
                  <input
                    type="number"
                    step="any"
                    value={form.venueLat}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, venueLat: e.target.value }))
                    }
                    placeholder="-33.8688"
                    className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </label>
                <label className="block text-xs text-stone-700">
                  Venue Longitude
                  <input
                    type="number"
                    step="any"
                    value={form.venueLng}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, venueLng: e.target.value }))
                    }
                    placeholder="151.2093"
                    className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </label>
                <label className="block text-xs text-stone-700">
                  Allowed radius (meters)
                  <input
                    type="number"
                    min={30}
                    max={5000}
                    value={form.venueRadiusMeters}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        venueRadiusMeters: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={captureCurrentVenueLocation}
                disabled={capturingLoc}
                className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
              >
                {capturingLoc ? "Getting GPS location…" : "Use my current location as venue"}
              </button>
              <label className="block text-xs text-stone-700">
                &ldquo;Who is known to you?&rdquo; list (comma or line separated — attendees can also type another name)
                <textarea
                  rows={2}
                  value={form.venueKnownToOptions}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      venueKnownToOptions: e.target.value,
                    }))
                  }
                  placeholder="e.g. Ramesh (Son), Kavitha (Daughter), Maithily, Jenosan"
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button
            disabled={busy}
            type="submit"
            className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white disabled:opacity-50 sm:w-auto sm:py-2"
          >
            {busy ? "Saving…" : editing ? "Save event" : "Create event"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(empty);
                setPendingPhotos([]);
              }}
              className="w-full rounded-lg border border-stone-300 px-4 py-2.5 text-sm text-stone-700 sm:w-auto sm:py-2"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 space-y-4">
        {sorted.length === 0 ? (
          <p className="text-sm text-stone-500">No events yet.</p>
        ) : (
          sorted.map((ev) => {
            const photos = ev.photos ?? [];
            const rsvps = ev.rsvps ?? [];
            return (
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
                <div className="text-xs text-stone-500">{rsvps.length} RSVP(s)</div>
              </div>
              {ev.description && <p className="mt-3 text-sm text-stone-700">{ev.description}</p>}
              <div className="mt-4">
                <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                  Photos ({photos.length}/{MAX_EVENT_PHOTOS})
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {photos.map((photo, photoIndex) => (
                    <div key={photo.fileKey} className="relative h-24 w-24 overflow-hidden rounded-lg border border-stone-200">
                      <button
                        type="button"
                        className="absolute inset-0"
                        aria-label="View photo larger"
                        onClick={() =>
                          setLightbox({
                            photos: photos.map((p) => ({ src: p.url })),
                            index: photoIndex,
                          })
                        }
                      >
                        <Image
                          src={photo.url}
                          alt=""
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePhoto(ev.eventId, photo.fileKey)}
                        className="absolute right-1 top-1 z-10 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_EVENT_PHOTOS && (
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
                <button
                  type="button"
                  onClick={() => void openWhatsApp(ev)}
                  disabled={sharingId === ev.eventId}
                  className="rounded-lg border border-emerald-300 px-3 py-1.5 text-sm text-emerald-800 disabled:opacity-50"
                >
                  {sharingId === ev.eventId ? "Preparing…" : "Share on WhatsApp"}
                </button>
                {photos.length > 0 && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 text-xs text-emerald-900">
                    <input
                      type="checkbox"
                      checked={attachWhatsAppImages[ev.eventId] ?? true}
                      onChange={(e) =>
                        setAttachWhatsAppImages((prev) => ({
                          ...prev,
                          [ev.eventId]: e.target.checked,
                        }))
                      }
                      className="rounded border-emerald-400 text-emerald-700"
                    />
                    Attach {photos.length === 1 ? "photo" : `${photos.length} photos`}
                  </label>
                )}
                <button type="button" onClick={() => downloadRsvpCsv(ev)} disabled={rsvps.length===0} className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 disabled:opacity-40">Export RSVPs CSV</button>
                {ev.venueSignInEnabled && ev.venueSignInToken && (
                  <>
                    <button
                      type="button"
                      onClick={() => setQrEvent(ev)}
                      className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1.5 text-sm font-medium text-maroon-800 hover:bg-maroon-100"
                    >
                      Venue QR Code
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadVenueSignInsCsv(ev)}
                      disabled={(ev.venueSignIns ?? []).length === 0}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 disabled:opacity-40"
                    >
                      Export Venue Sign-Ins ({(ev.venueSignIns ?? []).length})
                    </button>
                  </>
                )}
                <button type="button" onClick={() => removeEvent(ev.eventId)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700">Delete</button>
                <Link href={`/memorial/${memorial?.slug ?? ""}/events/${ev.eventId}/rsvp`} className="rounded-lg border border-gold-300 px-3 py-1.5 text-sm text-gold-800">Public RSVP link</Link>
              </div>
              {rsvps.length > 0 && (
                <div className="mt-4 border-t border-stone-100 pt-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-stone-500">RSVPs</p>
                  <ul className="mt-2 space-y-1 text-sm text-stone-700">
                    {rsvps.slice(0, 8).map((r) => (
                      <li key={r.email}>{r.name || r.email} — {r.status}{r.guestCount ? ` (${r.guestCount})` : ""}</li>
                    ))}
                  </ul>
                </div>
              )}
              {(ev.venueSignIns ?? []).length > 0 && (
                <div className="mt-4 border-t border-stone-100 pt-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                    Venue Sign-Ins ({(ev.venueSignIns ?? []).length})
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-stone-700">
                    {(ev.venueSignIns ?? []).slice(0, 10).map((s) => (
                      <li key={s.signInId}>
                        <span className="font-medium">{s.name}</span> — known to{" "}
                        <span>{s.knownTo}</span>
                        {s.email ? ` · ${s.email}` : ""}
                        {s.address ? ` · ${s.address}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            );
          })
        )}
      </div>

      {qrEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setQrEvent(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-xl text-maroon-900">
              {qrEvent.title} — Venue Sign-In QR
            </h3>
            <p className="mt-1 text-xs text-stone-600">
              {formatDate(qrEvent.date)}
              {qrEvent.location ? ` · ${qrEvent.location}` : ""}
            </p>
            <div className="my-4 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(venueCheckInUrl(qrEvent))}`}
                alt="Venue Sign-In QR Code"
                className="h-64 w-64 rounded-lg border border-stone-200 p-2"
              />
            </div>
            <p className="text-xs text-stone-500">
              {qrEvent.venueLat != null && qrEvent.venueLng != null
                ? `Venue geofence active: works within ${qrEvent.venueRadiusMeters ?? 300}m of venue GPS coordinates.`
                : "Tip: Edit this event and add venue GPS coordinates to restrict sign-in strictly to the venue."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(venueCheckInUrl(qrEvent));
                  setMessage("Venue sign-in link copied.");
                }}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
              >
                Copy link
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
              >
                Print QR Poster
              </button>
              <button
                type="button"
                onClick={() => setQrEvent(null)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onIndexChange={(index) => setLightbox((prev) => (prev ? { ...prev, index } : prev))}
        />
      )}
      </PlanFeatureGate>
    </div>
  );
}
