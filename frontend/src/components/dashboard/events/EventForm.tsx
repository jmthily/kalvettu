"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import {
  EVENT_TEMPLATES,
  MAX_EVENT_PHOTOS,
  emptyEventForm as empty,
  type EventFormData,
} from "@/components/dashboard/events/event-form";
import { AdminEnglishTranslationField } from "@/components/AdminEnglishTranslationField";
import { eventDescriptionScope } from "@/lib/translation-scope";
import type { EventType } from "@/lib/types";

export type EventFormProps = {
  memorialId: string;
  submit: (e: React.FormEvent<HTMLFormElement>) => void;
  editing: string | null;
  form: EventFormData;
  setForm: Dispatch<SetStateAction<EventFormData>>;
  eventFeatures: string[];
  capturingLoc: boolean;
  captureCurrentVenueLocation: () => void;
  pendingPhotos: File[];
  pendingInputRef: RefObject<HTMLInputElement | null>;
  onPickPending: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setPendingPhotos: Dispatch<SetStateAction<File[]>>;
  busy: boolean;
  setEditing: Dispatch<SetStateAction<string | null>>;
};

export function EventForm({
  memorialId,
  submit,
  editing,
  form,
  setForm,
  eventFeatures,
  capturingLoc,
  captureCurrentVenueLocation,
  pendingPhotos,
  pendingInputRef,
  onPickPending,
  setPendingPhotos,
  busy,
  setEditing,
}: EventFormProps) {

  return (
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
                if (eventFeatures.includes("events"))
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
        {editing && form.description.trim() ? (
          <AdminEnglishTranslationField
            memorialId={memorialId}
            scope={eventDescriptionScope(memorialId, editing)}
            sourceText={form.description}
            rows={3}
          />
        ) : null}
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

        {eventFeatures.includes("venueSignIn") ? (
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
        ) : null}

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
  );
}
