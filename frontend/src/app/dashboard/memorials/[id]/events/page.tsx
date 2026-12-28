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

import {
  EVENT_TEMPLATES,
  emptyEventForm as empty,
  MAX_EVENT_PHOTOS,
} from "@/components/dashboard/events/event-form";
import { EventForm } from "@/components/dashboard/events/EventForm";
import { EventList } from "@/components/dashboard/events/EventList";
import { EventQrModal } from "@/components/dashboard/events/EventQrModal";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

function splitNames(input: string): string[] {
  return input
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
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
    <DashboardShell>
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

      <EventForm
        submit={submit}
        editing={editing}
        form={form}
        setForm={setForm}
        eventFeatures={eventFeatures}
        capturingLoc={capturingLoc}
        captureCurrentVenueLocation={captureCurrentVenueLocation}
        pendingPhotos={pendingPhotos}
        pendingInputRef={pendingInputRef}
        onPickPending={onPickPending}
        setPendingPhotos={setPendingPhotos}
        busy={busy}
        setEditing={setEditing}
      />

      <EventList
        sorted={sorted}
        memorial={memorial}
        uploadingId={uploadingId}
        sendingId={sendingId}
        sharingId={sharingId}
        attachWhatsAppImages={attachWhatsAppImages}
        setAttachWhatsAppImages={setAttachWhatsAppImages}
        setLightbox={setLightbox}
        removePhoto={(eventId, fileKey) => void removePhoto(eventId, fileKey)}
        uploadPhoto={(eventId, e) => void uploadPhoto(eventId, e)}
        startEdit={startEdit}
        sendReminder={(event) => void sendReminder(event)}
        openWhatsApp={(ev) => void openWhatsApp(ev)}
        setQrEvent={setQrEvent}
        removeEvent={(eventId) => void removeEvent(eventId)}
      />

      {qrEvent && (
        <EventQrModal
          qrEvent={qrEvent}
          venueCheckInUrl={venueCheckInUrl}
          setMessage={setMessage}
          setQrEvent={setQrEvent}
        />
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
    </DashboardShell>
  );
}
