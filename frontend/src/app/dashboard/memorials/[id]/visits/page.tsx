"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { formatDate } from "@/lib/utils";
import { fileExtension } from "@/lib/file-hash";
import type { HomeVisit, HomeVisitThanksTemplate, Memorial } from "@/lib/types";
import {
  HOME_VISIT_THANKS_LABELS,
  buildVoteOfThanksMessage,
} from "@/lib/home-visit-thanks";

const MAX_PHOTOS = 6;

const emptyForm = {
  visitorNames: "",
  visitDate: new Date().toISOString().slice(0, 10),
  note: "",
  visitorEmail: "",
  visitedHome: true,
  sharedFood: false,
};

function defaultThanksTemplate(v: HomeVisit): HomeVisitThanksTemplate {
  if (v.sharedFood && v.visitedHome !== false) return "both";
  if (v.sharedFood) return "food";
  return "visit";
}

function visitKindBadges(v: HomeVisit) {
  const tags: string[] = [];
  if (v.visitedHome !== false) tags.push("Visited home");
  if (v.sharedFood) tags.push("Food & care");
  return tags;
}

function normalizeImageContentType(file: File): string {
  const raw = (file.type || "").toLowerCase();
  if (raw === "image/jpg" || raw === "image/pjpeg" || !raw) return "image/jpeg";
  return raw;
}

export default function MemorialHomeVisitsPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [visits, setVisits] = useState<HomeVisit[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{
    photos: { src: string }[];
    index: number;
  } | null>(null);

  const load = useCallback(async () => {
    const [m, rows] = await Promise.all([
      api.memorials.get(id),
      api.homeVisits.list(id),
    ]);
    setMemorial(m);
    setVisits(rows);
  }, [id]);

  useEffect(() => {
    void load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load visits")
    );
  }, [load]);

  async function uploadVisitPhoto(visitId: string, file: File) {
    const ext = fileExtension(file.name);
    const contentType = normalizeImageContentType(file);
    const { fileKey, uploadUrl } = await api.homeVisits.presignPhoto(id, visitId, {
      contentType,
      fileSize: file.size,
      fileExtension: ext === "jpeg" ? "jpg" : ext,
    });
    const put = await fetch(uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": contentType },
    });
    if (!put.ok) throw new Error("Photo upload failed");
    return api.homeVisits.confirmPhoto(id, visitId, { fileKey });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const body = {
      visitorNames: form.visitorNames.trim(),
      visitDate: form.visitDate,
      note: form.note.trim() || undefined,
      visitorEmail: form.visitorEmail.trim() || undefined,
      visitedHome: form.visitedHome,
      sharedFood: form.sharedFood,
    };
    try {
      let saved: HomeVisit;
      if (editingId) {
        saved = await api.homeVisits.update(id, editingId, body);
      } else {
        saved = await api.homeVisits.create(id, body);
      }
      for (const file of pendingPhotos) {
        saved = await uploadVisitPhoto(saved.visitId, file);
      }
      setVisits((prev) => {
        const without = prev.filter((v) => v.visitId !== saved.visitId);
        return [saved, ...without].sort((a, b) => b.visitDate.localeCompare(a.visitDate));
      });
      setForm(emptyForm);
      setPendingPhotos([]);
      setEditingId(null);
      setMessage(editingId ? "Visit updated." : "Visit recorded.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save visit");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(v: HomeVisit) {
    setEditingId(v.visitId);
    setForm({
      visitorNames: v.visitorNames,
      visitDate: v.visitDate,
      note: v.note ?? "",
      visitorEmail: v.visitorEmail ?? "",
      visitedHome: v.visitedHome !== false,
      sharedFood: Boolean(v.sharedFood),
    });
    setPendingPhotos([]);
    setError(null);
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function removeVisit(visitId: string) {
    if (!window.confirm("Delete this visit record?")) return;
    setError(null);
    try {
      await api.homeVisits.remove(id, visitId);
      setVisits((prev) => prev.filter((v) => v.visitId !== visitId));
      if (editingId === visitId) {
        setEditingId(null);
        setForm(emptyForm);
      }
      setMessage("Visit deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  async function onAddPhoto(visitId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    setUploadingId(visitId);
    setError(null);
    try {
      await uploadVisitPhoto(visitId, file);
      await load();
      setMessage("Photo added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo");
    } finally {
      setUploadingId(null);
    }
  }

  async function onRemovePhoto(visitId: string, fileKey: string) {
    if (!window.confirm("Remove this photo?")) return;
    setError(null);
    try {
      await api.homeVisits.removePhoto(id, visitId, { fileKey });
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

      <MemorialAdminTabs memorialId={id} active="visits" plan={memorial?.plan} />

      <SectionTitle
        title={memorial ? `Visits & memories — ${memorial.fullName}` : "Visits & memories"}
        subtitle="A private family journal: who came, the food they prepared, and photos to remember their kindness. Vote of thanks is optional and separate—one personal message at a time."
      />

      {error && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          {message}
        </p>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-6 space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <h3 className="font-serif text-lg text-maroon-800">
          {editingId ? "Edit memory" : "Record a visit or meal"}
        </h3>
        <p className="text-sm text-stone-600">
          Capture who gave their time—at your home, with food, or both—then add photos
          your family can look back on. Nothing here is shown on the public memorial page.
        </p>
        <fieldset className="flex flex-wrap gap-4 text-sm text-stone-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.visitedHome}
              onChange={(e) =>
                setForm((f) => ({ ...f, visitedHome: e.target.checked }))
              }
            />
            Visited our home
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.sharedFood}
              onChange={(e) =>
                setForm((f) => ({ ...f, sharedFood: e.target.checked }))
              }
            />
            Brought food / shared a meal
          </label>
        </fieldset>
        <label className="block text-sm text-stone-700">
          Who came (names)
          <textarea
            required
            rows={2}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            placeholder="Names, families, or groups — e.g. Ravi & family, church friends"
            value={form.visitorNames}
            onChange={(e) => setForm((f) => ({ ...f, visitorNames: e.target.value }))}
          />
        </label>
        <label className="block text-sm text-stone-700">
          Visit date
          <input
            type="date"
            required
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={form.visitDate}
            onChange={(e) => setForm((f) => ({ ...f, visitDate: e.target.value }))}
          />
        </label>
        <label className="block text-sm text-stone-700">
          Memory note (optional)
          <textarea
            rows={2}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            placeholder="What they brought, stories from the visit, how it helped…"
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
        </label>
        <label className="block text-sm text-stone-700">
          Visitor email (optional — for vote of thanks)
          <input
            type="email"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={form.visitorEmail}
            onChange={(e) => setForm((f) => ({ ...f, visitorEmail: e.target.value }))}
          />
        </label>
        {!editingId && (
          <div>
            <p className="text-sm font-medium text-stone-700">Photos (optional)</p>
            <input
              type="file"
              accept="image/*"
              multiple
              className="mt-1 block w-full text-sm"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []).filter((f) =>
                  f.type.startsWith("image/")
                );
                setPendingPhotos((prev) => [...prev, ...files].slice(0, MAX_PHOTOS));
                e.target.value = "";
              }}
            />
            {pendingPhotos.length > 0 && (
              <p className="mt-1 text-xs text-stone-500">
                {pendingPhotos.length} photo(s) will upload after you save.
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy ? "Saving…" : editingId ? "Save changes" : "Add visit"}
          </button>
          {editingId && (
            <button
              type="button"
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
                setPendingPhotos([]);
              }}
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <section className="mt-10">
        <h3 className="font-serif text-lg text-maroon-800">Visit log ({visits.length})</h3>
        {visits.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">
            Record each visit or meal shared during these days. Photos and notes stay in your
            family dashboard as a lasting memory of who stood with you.
          </p>
        ) : (
          <ul className="mt-4 space-y-5">
            {visits.map((v) => (
              <li
                key={v.visitId}
                className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-maroon-900">{v.visitorNames}</p>
                    <p className="text-sm text-stone-600">{formatDate(v.visitDate)}</p>
                    {visitKindBadges(v).length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {visitKindBadges(v).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-cream-100 px-2 py-0.5 text-[11px] font-medium text-maroon-900"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {v.note && (
                      <p className="mt-2 text-sm text-stone-700 whitespace-pre-wrap">{v.note}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="text-sm text-maroon-700 underline"
                      onClick={() => startEdit(v)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-sm text-red-700 underline"
                      onClick={() => void removeVisit(v.visitId)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
                    Photos ({v.photos.length}/{MAX_PHOTOS})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {v.photos.map((photo, idx) => (
                      <div key={photo.fileKey} className="relative h-20 w-20 overflow-hidden rounded-lg border">
                        <button
                          type="button"
                          className="absolute inset-0"
                          onClick={() =>
                            setLightbox({
                              photos: v.photos.map((p) => ({ src: p.url })),
                              index: idx,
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
                          className="absolute right-0.5 top-0.5 rounded bg-black/60 px-1 text-[10px] text-white"
                          onClick={() => void onRemovePhoto(v.visitId, photo.fileKey)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {v.photos.length < MAX_PHOTOS && (
                      <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-lg border border-dashed border-stone-300 text-xs text-stone-500">
                        {uploadingId === v.visitId ? "…" : "+ Photo"}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={uploadingId === v.visitId}
                          onChange={(e) => void onAddPhoto(v.visitId, e)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <ThanksPanel memorial={memorial} visit={v} memorialId={id} onSent={load} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onIndexChange={(index) => setLightbox((prev) => (prev ? { ...prev, index } : prev))}
        />
      )}
    </DashboardShell>
  );
}

function ThanksPanel({
  memorial,
  visit,
  memorialId,
  onSent,
}: {
  memorial: Memorial | null;
  visit: HomeVisit;
  memorialId: string;
  onSent: () => Promise<void>;
}) {
  const [template, setTemplate] = useState<HomeVisitThanksTemplate>(
    visit.thanksTemplate ?? defaultThanksTemplate(visit)
  );
  const [toEmail, setToEmail] = useState(visit.visitorEmail ?? "");
  const [visitorName, setVisitorName] = useState(
    visit.visitorNames.split(/[,;&]/)[0]?.trim() ?? ""
  );
  const [personalNote, setPersonalNote] = useState("");
  const [familySignOff, setFamilySignOff] = useState(
    memorial ? `The family of ${memorial.fullName}` : ""
  );
  const [sending, setSending] = useState(false);
  const [localError, setLocalError] = useState("");

  const memorialName = memorial?.fullName ?? "our loved one";
  const preview = buildVoteOfThanksMessage({
    template,
    memorialName,
    visitorName,
    familySignOff,
    personalNote,
  });

  async function sendEmail() {
    if (!toEmail.trim()) {
      setLocalError("Enter an email address.");
      return;
    }
    setSending(true);
    setLocalError("");
    try {
      await api.homeVisits.sendThanks(memorialId, visit.visitId, {
        toEmail: toEmail.trim(),
        visitorName: visitorName.trim() || visit.visitorNames,
        template,
        personalNote: personalNote.trim() || undefined,
        familySignOff: familySignOff.trim() || undefined,
      });
      await onSent();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Could not send email");
    } finally {
      setSending(false);
    }
  }

  function copyMessage() {
    void navigator.clipboard.writeText(preview.text);
  }

  return (
    <div className="mt-5 rounded-lg border border-gold-200/80 bg-gold-50/50 p-4">
      <h4 className="text-sm font-medium text-maroon-900">Vote of thanks (optional)</h4>
      <p className="mt-1 text-xs text-stone-600">
        Thank this visitor personally—template matches how they helped. Your memory log
        above stays private; this goes only to the email you choose.
      </p>
      {visit.thanksSentAt && (
        <p className="mt-2 text-xs text-green-800">
          Thanks emailed to {visit.thanksSentTo} on {formatDate(visit.thanksSentAt)} (
          {visit.thanksTemplate && HOME_VISIT_THANKS_LABELS[visit.thanksTemplate]}).
        </p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-stone-700">
          Template
          <select
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={template}
            onChange={(e) => setTemplate(e.target.value as HomeVisitThanksTemplate)}
          >
            {(Object.keys(HOME_VISIT_THANKS_LABELS) as HomeVisitThanksTemplate[]).map((k) => (
              <option key={k} value={k}>
                {HOME_VISIT_THANKS_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-stone-700">
          Send to email
          <input
            type="email"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={toEmail}
            onChange={(e) => setToEmail(e.target.value)}
          />
        </label>
        <label className="text-sm text-stone-700">
          Greeting name
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={visitorName}
            onChange={(e) => setVisitorName(e.target.value)}
          />
        </label>
        <label className="text-sm text-stone-700">
          Sign-off
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={familySignOff}
            onChange={(e) => setFamilySignOff(e.target.value)}
          />
        </label>
      </div>
      <label className="mt-3 block text-sm text-stone-700">
        Personal line (optional)
        <textarea
          rows={2}
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          value={personalNote}
          onChange={(e) => setPersonalNote(e.target.value)}
        />
      </label>
      <pre className="mt-3 max-h-48 overflow-auto rounded-lg border border-stone-200 bg-white p-3 text-xs leading-relaxed text-stone-800 whitespace-pre-wrap">
        {preview.text}
      </pre>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={sending}
          onClick={() => void sendEmail()}
          className="rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send email"}
        </button>
        <button
          type="button"
          onClick={copyMessage}
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700"
        >
          Copy for WhatsApp
        </button>
      </div>
      {localError && <p className="mt-2 text-xs text-red-600">{localError}</p>}
    </div>
  );
}