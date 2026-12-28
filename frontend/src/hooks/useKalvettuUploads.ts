"use client";

import { api } from "@/lib/api";
import { fileExtension } from "@/lib/file-hash";
import {
  isBookCoverPhoto,
  KALVETTU_ASSET_CAPTION_PREFIX,
} from "@/lib/book-cover";
import { uploadMedia } from "@/lib/upload-media";
import type { MediaItem, Memorial } from "@/lib/types";

export type KalvettuUploadMediaState = {
  setAllMedia: (media: MediaItem[]) => void;
  setPhotos: (photos: MediaItem[] | ((prev: MediaItem[]) => MediaItem[])) => void;
  setSelectedPhotoIds: (
    ids: string[] | ((prev: string[]) => string[])
  ) => void;
  setPhotoCaption: (caption: string) => void;
  setUploadingPhoto: (uploading: boolean) => void;
};

export type KalvettuUploadStatus = {
  setError: (error: string | null) => void;
  setMessage: (message: string | null) => void;
  markDirty: () => void;
};

export function useKalvettuUploads({
  id,
  memorial,
  allMedia,
  photoCaption,
  media,
  status,
}: {
  id: string;
  memorial: Memorial | null;
  allMedia: MediaItem[];
  photoCaption: string;
  media: KalvettuUploadMediaState;
  status: KalvettuUploadStatus;
}) {
  const {
    setAllMedia,
    setPhotos,
    setSelectedPhotoIds,
    setPhotoCaption,
    setUploadingPhoto,
  } = media;
  const { setError, setMessage, markDirty } = status;

  async function uploadKalvettuImage(file: File): Promise<string | null> {
    setError(null);
    setMessage(null);
    try {
      const ext = fileExtension(file.name);
      const contentType =
        (file.type || "").split(";")[0].trim() || "image/jpeg";
      const { mediaId, saved: created } = await uploadMedia(id, file, {
        mediaType: "photo",
        contentType,
        fileExtension: ext,
        caption: `${KALVETTU_ASSET_CAPTION_PREFIX}${file.name.replace(/\.[^.]+$/, "")}`,
        uploadError: (statusCode) => `Upload failed (HTTP ${statusCode})`,
      });
      const finalId = created.mediaId ?? mediaId;
      try {
        await api.media.approve(id, finalId, true);
      } catch {
        /* already approved or non-fatal */
      }
      const latestMedia = await api.media.list(id).catch(() => allMedia);
      setAllMedia(latestMedia);
      markDirty();
      return `media:${finalId}`;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload image"
      );
      return null;
    }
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
      const { mediaId, saved } = await uploadMedia(id, file, {
        mediaType: "photo",
        contentType,
        fileExtension: ext,
        caption: photoCaption.trim() || undefined,
        privacyLevel: "public",
      });
      const finalId = saved.mediaId || mediaId;
      await api.media.approve(id, finalId, true);
      setPhotoCaption("");
      const listed = await api.media
        .list(id)
        .catch(() => api.media.listBook(id).catch(() => [] as MediaItem[]));
      const approvedPhotos = listed.filter(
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

  return { uploadKalvettuImage, handlePhotoUpload, handleDeletePhoto };
}
