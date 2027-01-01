"use client";

import Link from "next/link";
import Image from "next/image";
import { formatDate } from "@/lib/utils";
import { downloadRsvpCsv } from "@/lib/rsvp-csv";
import { MAX_EVENT_PHOTOS } from "@/components/dashboard/events/event-form";
import type { Memorial, MemorialEvent } from "@/lib/types";
import type { Dispatch, SetStateAction } from "react";
import { AdminEnglishTranslationField } from "@/components/AdminEnglishTranslationField";
import { TranslateToEnglish } from "@/components/TranslateToEnglish";
import { eventDescriptionScope } from "@/lib/translation-scope";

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

export type EventListProps = {
  sorted: MemorialEvent[];
  memorial: Memorial | null;
  uploadingId: string | null;
  sendingId: string | null;
  sharingId: string | null;
  attachWhatsAppImages: Record<string, boolean>;
  setAttachWhatsAppImages: Dispatch<SetStateAction<Record<string, boolean>>>;
  setLightbox: Dispatch<SetStateAction<{ photos: { src: string }[]; index: number } | null>>;
  removePhoto: (eventId: string, fileKey: string) => void;
  uploadPhoto: (eventId: string, e: React.ChangeEvent<HTMLInputElement>) => void;
  startEdit: (event: MemorialEvent) => void;
  sendReminder: (event: MemorialEvent) => void;
  openWhatsApp: (ev: MemorialEvent) => void;
  setQrEvent: Dispatch<SetStateAction<MemorialEvent | null>>;
  removeEvent: (eventId: string) => void;
};

export function EventList({
  sorted,
  memorial,
  uploadingId,
  sendingId,
  sharingId,
  attachWhatsAppImages,
  setAttachWhatsAppImages,
  setLightbox,
  removePhoto,
  uploadPhoto,
  startEdit,
  sendReminder,
  openWhatsApp,
  setQrEvent,
  removeEvent,
}: EventListProps) {

  return (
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
              {ev.description && (
                <>
                  <p className="mt-3 text-sm text-stone-700">{ev.description}</p>
                  <TranslateToEnglish
                    source={ev.description}
                    cacheScope={
                      memorial
                        ? eventDescriptionScope(memorial.memorialId, ev.eventId)
                        : undefined
                    }
                    className="mt-2"
                  />
                  {memorial ? (
                    <div className="mt-3">
                      <AdminEnglishTranslationField
                        memorialId={memorial.memorialId}
                        scope={eventDescriptionScope(
                          memorial.memorialId,
                          ev.eventId
                        )}
                        sourceText={ev.description}
                        rows={3}
                      />
                    </div>
                  ) : null}
                </>
              )}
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
  );
}
