"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanFeatureGate } from "@/components/PlanFeatureGate";
import { MediaAccessAdmin } from "@/components/MediaAccessAdmin";
import { fileExtension, sha256Hex } from "@/lib/file-hash";
import { isBookCoverPhoto } from "@/lib/book-cover";
import type { MediaItem, Memorial } from "@/lib/types";

type UploadKind = "photo" | "video" | "audio";

const ACCEPT: Record<UploadKind, string> = {
  photo: "image/jpeg,image/png,image/webp,image/gif",
  video: "video/mp4,video/webm,video/quicktime",
  audio: "audio/mpeg,audio/wav,audio/webm,audio/ogg,audio/mp4",
};

export default function MemorialPhotosPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [caption, setCaption] = useState("");
  const [uploadKind, setUploadKind] = useState<UploadKind>("photo");
  const [entitlementFeatures, setEntitlementFeatures] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const [m, media, ent] = await Promise.all([
        api.memorials.get(id),
        api.media.list(id),
        api.billing.entitlements(id).catch(() => null),
      ]);
      setMemorial(m);
      setEntitlementFeatures(
        Array.isArray(ent?.features)
          ? (ent.features as string[])
          : Array.isArray(m.features)
            ? m.features
            : []
      );
      setItems(
        media.filter(
          (x) =>
            (x.mediaType === "photo" ||
              x.mediaType === "video" ||
              x.mediaType === "audio") &&
            !isBookCoverPhoto(x, m)
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load media");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const pending = useMemo(() => items.filter((x) => !x.approved), [items]);
  const approved = useMemo(() => items.filter((x) => x.approved), [items]);

  const MAX_BATCH_PHOTOS = 20;
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    const maxFiles = uploadKind === "photo" ? MAX_BATCH_PHOTOS : 1;
    const batch = picked.slice(0, maxFiles);
    const trimmed = picked.length - batch.length;

    setBusy(true);
    setError(null);
    setMessage(null);
    setUploadProgress(null);

    let uploadedCount = 0;
    let duplicateCount = 0;
    let failedCount = 0;

    try {
      for (let i = 0; i < batch.length; i++) {
        const file = batch[i];
        if (batch.length > 1) {
          setUploadProgress(`Uploading ${i + 1} of ${batch.length}…`);
        }
        try {
          const ext = fileExtension(file.name);
          const contentHash = await sha256Hex(file);
          const contentType =
            (file.type || "").split(";")[0].trim() ||
            (uploadKind === "photo"
              ? "image/jpeg"
              : uploadKind === "video"
                ? "video/mp4"
                : "audio/mpeg");
          const { mediaId, fileKey, uploadUrl } = await api.media.presign(id, {
            mediaType: uploadKind,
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
            mediaType: uploadKind,
            contentType,
            fileSize: file.size,
            fileExtension: ext,
            caption: caption.trim() || undefined,
            privacyLevel: "public",
            contentHash,
          });
          if (saved.duplicate) duplicateCount += 1;
          else uploadedCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      setCaption("");
      const label =
        uploadKind === "photo" ? "photo" : uploadKind === "video" ? "video" : "audio";
      const parts: string[] = [];
      if (uploadedCount > 0) {
        parts.push(
          `Uploaded ${uploadedCount} ${label}${uploadedCount === 1 ? "" : "s"} (needs approval before appearing publicly).`
        );
      }
      if (duplicateCount > 0) {
        parts.push(`${duplicateCount} duplicate${duplicateCount === 1 ? "" : "s"} skipped.`);
      }
      if (trimmed > 0) {
        parts.push(`Only the first ${maxFiles} images were uploaded at once.`);
      }
      if (parts.length > 0) setMessage(parts.join(" "));
      if (failedCount > 0) {
        setError(`${failedCount} file${failedCount === 1 ? "" : "s"} failed to upload.`);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload media");
    } finally {
      setBusy(false);
      setUploadProgress(null);
      e.target.value = "";
    }
  }

  async function setApproved(mediaId: string, next: boolean) {
    setError(null);
    try {
      await api.media.approve(id, mediaId, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update approval");
    }
  }

  async function remove(mediaId: string) {
    if (!window.confirm("Delete this media item permanently?")) return;
    setError(null);
    try {
      await api.media.remove(id, mediaId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete media");
    }
  }

  async function dedupe() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.media.dedupe(id);
      setMessage(
        res.removed > 0
          ? `Removed ${res.removed} duplicate item(s). Kept ${res.kept}.`
          : "No duplicates found."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove duplicates");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <Link href="/dashboard/memorials" className="text-sm text-maroon-700 underline">
          ← Back to memorials
        </Link>
      </div>

      <MemorialAdminTabs memorialId={id} active="photos" plan={memorial?.plan} />

      <SectionTitle
        title={memorial ? `Media — ${memorial.fullName}` : "Media"}
        subtitle="Upload photos, videos, or voice recordings. New items need approval before they appear on the public memorial."
      />

      <PlanFeatureGate
        memorialId={id}
        plan={memorial?.plan}
        ready={Boolean(memorial)}
        feature="photoGallery"
        title="Media gallery needs a higher plan"
        unlocked={
          entitlementFeatures.includes("photoGallery") ||
          entitlementFeatures.includes("tributeAudioVideo")
        }
      >
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

      <MediaAccessAdmin
        memorialId={id}
        memorial={memorial}
        onMemorialChange={setMemorial}
      />

      <div className="mt-6 space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="font-serif text-lg text-maroon-800">Upload</h3>
        <div className="flex flex-wrap gap-2">
          {(["photo", "video", "audio"] as UploadKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              disabled={busy}
              onClick={() => setUploadKind(kind)}
              className={`rounded-lg px-3 py-1.5 text-sm capitalize ${
                uploadKind === kind
                  ? "bg-maroon-700 text-white"
                  : "border border-stone-300 text-stone-700"
              }`}
            >
              {kind}
            </button>
          ))}
        </div>
        <label className="block text-sm text-stone-700">
          Caption (optional)
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:py-2">
            {busy
              ? uploadProgress ?? "Working…"
              : uploadKind === "photo"
                ? `Choose photos (up to ${MAX_BATCH_PHOTOS})`
                : `Choose ${uploadKind}`}
            <input
              type="file"
              accept={ACCEPT[uploadKind]}
              multiple={uploadKind === "photo"}
              className="hidden"
              disabled={busy}
              onChange={handleUpload}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={dedupe}
            className="rounded-lg border border-stone-300 px-4 py-2.5 text-sm text-stone-700 disabled:opacity-50 sm:py-2"
          >
            Remove duplicates
          </button>
        </div>
      </div>

      <section className="mt-8">
        <h3 className="font-serif text-lg text-maroon-800">
          Pending approval ({pending.length})
        </h3>
        {pending.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">Nothing waiting.</p>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((item) => (
              <MediaCard
                key={item.mediaId}
                item={item}
                onApprove={() => setApproved(item.mediaId, true)}
                onDelete={() => remove(item.mediaId)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h3 className="font-serif text-lg text-maroon-800">
          Approved ({approved.length})
        </h3>
        {approved.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">No approved media yet.</p>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {approved.map((item) => (
              <MediaCard
                key={item.mediaId}
                item={item}
                onUnapprove={() => setApproved(item.mediaId, false)}
                onDelete={() => remove(item.mediaId)}
              />
            ))}
          </div>
        )}
      </section>
      </PlanFeatureGate>
    </div>
  );
}

function MediaCard({
  item,
  onApprove,
  onUnapprove,
  onDelete,
}: {
  item: MediaItem;
  onApprove?: () => void;
  onUnapprove?: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
      <div className="relative aspect-square bg-stone-100">
        {item.mediaType === "photo" && item.fileUrl ? (
          <Image
            src={item.fileUrl}
            alt={item.caption || "Memorial photo"}
            fill
            className="object-cover"
            unoptimized
          />
        ) : item.mediaType === "video" && item.fileUrl ? (
          <video src={item.fileUrl} controls className="h-full w-full object-contain" />
        ) : item.mediaType === "audio" && item.fileUrl ? (
          <div className="flex h-full items-center justify-center p-4">
            <audio src={item.fileUrl} controls className="w-full" />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-stone-400">
            No preview
          </div>
        )}
      </div>
      <div className="space-y-2 p-3">
        <p className="text-xs uppercase tracking-wide text-stone-400">{item.mediaType}</p>
        {item.caption && <p className="text-sm text-stone-700">{item.caption}</p>}
        <div className="flex flex-wrap gap-2">
          {onApprove && (
            <button
              type="button"
              onClick={onApprove}
              className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs text-white"
            >
              Approve
            </button>
          )}
          {onUnapprove && (
            <button
              type="button"
              onClick={onUnapprove}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700"
            >
              Unapprove
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-700"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
