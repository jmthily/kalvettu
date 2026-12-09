"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { orderBookTributes } from "@/lib/book-tributes";
import { isBookCoverPhoto } from "@/lib/book-cover";
import { fileExtension } from "@/lib/file-hash";
import { formatDate } from "@/lib/utils";
import type { MediaItem, Memorial, Tribute } from "@/lib/types";

type TributeMode = "all" | "selected";
type PhotoMode = "all" | "selected";

function sortApproved(tributes: Tribute[]): Tribute[] {
  return orderBookTributes(tributes, "all", null);
}

function KalvettuTextSection({
  title,
  subtitle,
  placeholder,
  value,
  onChange,
  onClear,
  rows = 5,
}: {
  title: string;
  subtitle: string;
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
  onClear: () => void;
  rows?: number;
}) {
  const [editing, setEditing] = useState(Boolean(value.trim()));
  const hasContent = Boolean(value.trim());

  useEffect(() => {
    if (value.trim()) setEditing(true);
  }, [value]);

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-medium text-maroon-900">{title}</h2>
          <p className="text-xs text-stone-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-100"
            >
              + Add
            </button>
          )}
          {hasContent && (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`Clear ${title} from this Kalvettu?`)) return;
                onClear();
                setEditing(false);
              }}
              className="rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
            >
              Delete
            </button>
          )}
        </div>
      </div>
      {editing && (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="mt-3 w-full rounded-lg border border-stone-300 bg-cream-50/40 px-3 py-2 text-sm leading-relaxed text-stone-800 placeholder:text-stone-400 focus:border-maroon-500 focus:outline-none"
        />
      )}
    </section>
  );
}

export default function MemorialKalvettuPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [approved, setApproved] = useState<Tribute[]>([]);
  const [photos, setPhotos] = useState<MediaItem[]>([]);

  // Book chapters
  const [samarpanam, setSamarpanam] = useState("");
  const [panchapuranam, setPanchapuranam] = useState("");
  const [sivapuranam, setSivapuranam] = useState("");
  const [biography, setBiography] = useState("");
  const [mudivurai, setMudivurai] = useState("");
  const [nanriNavilal, setNanriNavilal] = useState("");

  // Book tributes
  const [tributeMode, setTributeMode] = useState<TributeMode>("all");
  const [selectedTributeIds, setSelectedTributeIds] = useState<string[]>([]);

  // Book photos
  const [photoMode, setPhotoMode] = useState<PhotoMode>("all");
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      api.memorials.get(id),
      api.tributes.list(id),
      api.media.list(id).catch(() => [] as MediaItem[]),
    ])
      .then(([m, tributes, media]) => {
        const sortedTributes = sortApproved(tributes.filter((t) => t.approved));
        const approvedPhotos = media.filter(
          (item) =>
            item.mediaType === "photo" &&
            item.approved &&
            !isBookCoverPhoto(item, m)
        );

        setMemorial(m);
        setApproved(sortedTributes);
        setPhotos(approvedPhotos);

        setSamarpanam(m.bookSamarpanam ?? "");
        setPanchapuranam(m.bookPanchapuranam ?? "");
        setSivapuranam(m.bookSivapuranam ?? "");
        setBiography(m.biography ?? m.lifeHistory ?? "");
        setMudivurai(m.bookMudivurai ?? "");
        setNanriNavilal(m.bookNanriNavilal ?? "");

        const nextTributeMode: TributeMode =
          m.bookTributeMode === "selected" ? "selected" : "all";
        setTributeMode(nextTributeMode);
        const savedTributeIds = m.bookTributeIds ?? [];
        if (savedTributeIds.length > 0) {
          const known = new Set(sortedTributes.map((t) => t.tributeId));
          setSelectedTributeIds(savedTributeIds.filter((tid) => known.has(tid)));
        } else {
          setSelectedTributeIds(sortedTributes.map((t) => t.tributeId));
        }

        const nextPhotoMode: PhotoMode =
          m.bookPhotoMode === "selected" ? "selected" : "all";
        setPhotoMode(nextPhotoMode);
        const savedPhotoIds = m.bookSelectedPhotoIds ?? [];
        if (savedPhotoIds.length > 0) {
          const known = new Set(approvedPhotos.map((p) => p.mediaId));
          setSelectedPhotoIds(savedPhotoIds.filter((pid) => known.has(pid)));
        } else {
          setSelectedPhotoIds(approvedPhotos.map((p) => p.mediaId));
        }

        setDirty(false);
      })
      .catch((e) =>
        setError(
          e instanceof Error ? e.message : "Failed to load Kalvettu settings"
        )
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const previewTributes = useMemo(
    () => orderBookTributes(approved, tributeMode, selectedTributeIds),
    [approved, tributeMode, selectedTributeIds]
  );

  function markDirty() {
    setDirty(true);
    setMessage(null);
  }

  function toggleTribute(tributeId: string) {
    markDirty();
    setSelectedTributeIds((prev) =>
      prev.includes(tributeId)
        ? prev.filter((x) => x !== tributeId)
        : [...prev, tributeId]
    );
  }

  function moveSelectedTribute(index: number, direction: -1 | 1) {
    markDirty();
    setSelectedTributeIds((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function togglePhoto(mediaId: string) {
    markDirty();
    setSelectedPhotoIds((prev) =>
      prev.includes(mediaId)
        ? prev.filter((x) => x !== mediaId)
        : [...prev, mediaId]
    );
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    setMessage(null);
    try {
      const ext = fileExtension(file.name);
      const contentType =
        (file.type || "").split(";")[0].trim() || "image/jpeg";
      const { mediaId, fileKey, uploadUrl } = await api.media.presign(id, {
        mediaType: "photo",
        contentType,
        fileSize: file.size,
        fileExtension: ext,
      });
      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
      });
      if (!put.ok) throw new Error("Upload to storage failed");
      const saved = await api.media.confirm(id, {
        mediaId,
        fileKey,
        mediaType: "photo",
        contentType,
        fileSize: file.size,
        fileExtension: ext,
        caption: photoCaption.trim() || undefined,
        privacyLevel: "public",
      });
      const finalId = saved.mediaId || mediaId;
      await api.media.approve(id, finalId, true);
      setPhotoCaption("");
      const media = await api.media.list(id).catch(() => [] as MediaItem[]);
      const approvedPhotos = media.filter(
        (item) =>
          item.mediaType === "photo" &&
          item.approved &&
          !isBookCoverPhoto(item, memorial)
      );
      setPhotos(approvedPhotos);
      setSelectedPhotoIds((prev) =>
        prev.includes(finalId) ? prev : [...prev, finalId]
      );
      setMessage("Photo uploaded and added to this Kalvettu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleDeletePhoto(mediaId: string) {
    if (!window.confirm("Delete this photo from the memorial?")) return;
    setError(null);
    try {
      await api.media.remove(id, mediaId);
      setPhotos((prev) => prev.filter((p) => p.mediaId !== mediaId));
      setSelectedPhotoIds((prev) => prev.filter((x) => x !== mediaId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete photo");
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        bookSamarpanam: samarpanam,
        bookPanchapuranam: panchapuranam,
        bookSivapuranam: sivapuranam,
        biography: biography,
        bookMudivurai: mudivurai,
        bookNanriNavilal: nanriNavilal,
        bookTributeMode: tributeMode,
        bookTributeIds: selectedTributeIds,
        bookPhotoMode: photoMode,
        bookSelectedPhotoIds: selectedPhotoIds,
      };
      const updated = await api.memorials.update(id, payload);
      setMemorial(updated);

      const chaptersSaved =
        (!samarpanam.trim() || updated.bookSamarpanam === samarpanam) &&
        (!panchapuranam.trim() || updated.bookPanchapuranam === panchapuranam) &&
        (!sivapuranam.trim() || updated.bookSivapuranam === sivapuranam) &&
        (!mudivurai.trim() || updated.bookMudivurai === mudivurai) &&
        (!nanriNavilal.trim() || updated.bookNanriNavilal === nanriNavilal);

      if (!chaptersSaved) {
        setError(
          "Kalvettu chapter fields did not save on the server. Redeploy the Kalvettu API (App Runner) so the new book chapter fields are accepted, then save again."
        );
        setSaving(false);
        return;
      }

      setDirty(false);
      setMessage(
        "Kalvettu book saved. Open the online book to preview or print."
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save Kalvettu");
    } finally {
      setSaving(false);
    }
  }

  if (!memorial && !error) {
    return <p className="p-6 text-stone-500">Loading…</p>;
  }

  const selectedOrderedTributes = selectedTributeIds
    .map((tid) => approved.find((t) => t.tributeId === tid))
    .filter((t): t is Tribute => Boolean(t));

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <MemorialAdminTabs memorialId={id} active="print" />

      <SectionTitle
        title="Kalvettu Book"
        subtitle="Add, edit, or delete sections of the remembrance book (சமர்ப்பணம், பஞ்சபுராணம், சிவபுராணம், Biography, tributes, photos, முடிவுரை)."
      />

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {memorial && (
        <div className="mb-6 rounded-xl border border-stone-200 bg-white p-4">
          <p className="font-serif text-lg text-maroon-800">
            {memorial.fullName}
          </p>
          {memorial.tamilName && (
            <p className="text-sm text-stone-600" lang="ta">
              {memorial.tamilName}
            </p>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Link
              href={`/memorial/${memorial.slug}?view=book`}
              className="inline-flex justify-center rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800"
            >
              Open online book
            </Link>
            <Link
              href={`/memorial/${memorial.slug}?view=book&print=1`}
              className="inline-flex justify-center rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50"
            >
              Open book &amp; print options
            </Link>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <KalvettuTextSection
          title="சமர்ப்பணம் (Samarpanam)"
          subtitle="Page 2 — family dedication."
          placeholder="Write or paste the சமர்ப்பணம் dedication…"
          value={samarpanam}
          onChange={(v) => {
            setSamarpanam(v);
            markDirty();
          }}
          onClear={() => {
            setSamarpanam("");
            markDirty();
          }}
          rows={5}
        />

        <KalvettuTextSection
          title="பஞ்சபுராணம் (Panchapuranam)"
          subtitle="Appears after Page 3 (Memorial Cover)."
          placeholder="Paste தேவாரம், திருவாசகம், திருவிசைப்பா, திருப்பல்லாண்டு, பெரியபுராணம் verses…"
          value={panchapuranam}
          onChange={(v) => {
            setPanchapuranam(v);
            markDirty();
          }}
          onClear={() => {
            setPanchapuranam("");
            markDirty();
          }}
          rows={6}
        />

        <KalvettuTextSection
          title="சிவபுராணம் (Sivapuranam)"
          subtitle="Appears after பஞ்சபுராணம்."
          placeholder="Paste சிவபுராணம் verses…"
          value={sivapuranam}
          onChange={(v) => {
            setSivapuranam(v);
            markDirty();
          }}
          onClear={() => {
            setSivapuranam("");
            markDirty();
          }}
          rows={6}
        />

        <KalvettuTextSection
          title="Biography"
          subtitle="Life story included in the book and memorial page."
          placeholder="Write the biography…"
          value={biography}
          onChange={(v) => {
            setBiography(v);
            markDirty();
          }}
          onClear={() => {
            setBiography("");
            markDirty();
          }}
          rows={6}
        />

        {/* Tributes section */}
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-medium text-maroon-900">
            Tributes in this Kalvettu
          </h2>
          <p className="text-xs text-stone-500">
            Each included tribute becomes its own page in the book, in the order
            below.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="tribute-mode"
                checked={tributeMode === "all"}
                onChange={() => {
                  setTributeMode("all");
                  markDirty();
                }}
              />
              All approved tributes ({approved.length})
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="tribute-mode"
                checked={tributeMode === "selected"}
                onChange={() => {
                  setTributeMode("selected");
                  markDirty();
                }}
              />
              Selected only ({previewTributes.length})
            </label>
          </div>

          {tributeMode === "selected" && (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setSelectedTributeIds(approved.map((t) => t.tributeId));
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty();
                    setSelectedTributeIds([]);
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
                >
                  Clear
                </button>
              </div>

              <ul className="space-y-2">
                {approved.length === 0 && (
                  <li className="text-sm text-stone-500">
                    No approved tributes yet.
                  </li>
                )}
                {approved.map((t) => {
                  const checked = selectedTributeIds.includes(t.tributeId);
                  return (
                    <li
                      key={t.tributeId}
                      className="flex items-start gap-3 rounded-lg border border-stone-200 px-3 py-2"
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        onChange={() => toggleTribute(t.tributeId)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-stone-800">
                          {t.name || "Anonymous"}
                          {t.relationship ? (
                            <span className="font-normal text-stone-500">
                              {" "}
                              · {t.relationship}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-stone-400">
                          {formatDate(t.createdAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {selectedOrderedTributes.length > 0 && (
                <div className="mt-3 border-t border-stone-100 pt-3">
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
                    Tribute page order
                  </h3>
                  <ol className="space-y-2">
                    {selectedOrderedTributes.map((t, index) => (
                      <li
                        key={t.tributeId}
                        className="flex items-center gap-2 rounded-lg border border-maroon-100 bg-maroon-50/40 px-3 py-2"
                      >
                        <span className="w-6 shrink-0 text-xs text-stone-400">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-stone-800">
                          {t.name || "Anonymous"}
                        </span>
                        <button
                          type="button"
                          aria-label="Move up"
                          disabled={index === 0}
                          onClick={() => moveSelectedTribute(index, -1)}
                          className="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label="Move down"
                          disabled={index === selectedOrderedTributes.length - 1}
                          onClick={() => moveSelectedTribute(index, 1)}
                          className="rounded border border-stone-300 px-2 py-0.5 text-xs disabled:opacity-40"
                        >
                          ↓
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}
        </section>

        {/* Photos to upload / include */}
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-medium text-maroon-900">Photos for Kalvettu</h2>
          <p className="text-xs text-stone-500">
            Upload new photos directly for the book, choose which photos appear,
            or delete unwanted ones.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              placeholder="Optional photo caption…"
              className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-100">
              <span>{uploadingPhoto ? "Uploading…" : "+ Upload photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploadingPhoto}
                onChange={(e) => void handlePhotoUpload(e)}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="photo-mode"
                checked={photoMode === "all"}
                onChange={() => {
                  setPhotoMode("all");
                  markDirty();
                }}
              />
              All photos ({photos.length})
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="photo-mode"
                checked={photoMode === "selected"}
                onChange={() => {
                  setPhotoMode("selected");
                  markDirty();
                }}
              />
              Selected only ({selectedPhotoIds.length})
            </label>
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((photo) => {
                const included =
                  photoMode === "all" ||
                  selectedPhotoIds.includes(photo.mediaId);
                return (
                  <div
                    key={photo.mediaId}
                    className={`overflow-hidden rounded-lg border p-2 ${
                      included
                        ? "border-maroon-300 bg-maroon-50/20"
                        : "border-stone-200 bg-stone-50/40 opacity-70"
                    }`}
                  >
                    {photo.fileUrl && (
                      <Image
                        src={photo.fileUrl}
                        alt={photo.caption || "Memorial photo"}
                        width={200}
                        height={160}
                        className="h-28 w-full rounded object-cover"
                        unoptimized
                      />
                    )}
                    {photo.caption && (
                      <p className="mt-1 truncate text-xs text-stone-600">
                        {photo.caption}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {photoMode === "selected" ? (
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-stone-700">
                          <input
                            type="checkbox"
                            checked={selectedPhotoIds.includes(photo.mediaId)}
                            onChange={() => togglePhoto(photo.mediaId)}
                          />
                          Include
                        </label>
                      ) : (
                        <span className="text-[11px] text-stone-400">
                          Included
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeletePhoto(photo.mediaId)}
                        className="text-xs text-red-600 underline hover:text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <KalvettuTextSection
          title="முடிவுரை (Mudivurai)"
          subtitle="Closing note — appears before the Family Tree."
          placeholder="Write or paste the முடிவுரை closing note…"
          value={mudivurai}
          onChange={(v) => {
            setMudivurai(v);
            markDirty();
          }}
          onClear={() => {
            setMudivurai("");
            markDirty();
          }}
          rows={5}
        />

        <KalvettuTextSection
          title="நன்றி நவிலல் / Acknowledgements (Back cover)"
          subtitle="Last page / back cover of the Kalvettu book."
          placeholder="Write நன்றி நவிலல் (Tamil) or Acknowledgements (English)…"
          value={nanriNavilal}
          onChange={(v) => {
            setNanriNavilal(v);
            markDirty();
          }}
          onClear={() => {
            setNanriNavilal("");
            markDirty();
          }}
          rows={5}
        />
      </div>

      <div className="sticky bottom-3 mt-6 flex flex-col gap-2 rounded-xl border border-stone-200 bg-white/95 p-3 shadow-md backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-stone-500">
          {dirty ? (
            <span className="font-medium text-amber-700">
              You have unsaved changes
            </span>
          ) : (
            "All changes saved"
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !dirty}
          className="rounded-lg bg-maroon-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save Kalvettu"}
        </button>
      </div>
    </div>
  );
}
