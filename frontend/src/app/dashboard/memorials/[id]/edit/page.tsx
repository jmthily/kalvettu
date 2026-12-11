"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { FormInput, TextAreaInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import type { MediaItem, Memorial } from "@/lib/types";
import type { DeathNoticeConfig, FuneralVideoItem } from "@/lib/kalvettu-book-config";
import { KALVETTU_ASSET_CAPTION_PREFIX } from "@/lib/book-cover";
import {
  DEFAULT_MEMORIAL_SECTION_EXPANDED,
  MEMORIAL_SECTION_LABELS,
  normalizeSectionExpanded,
  normalizeSectionOrder,
  type MemorialSectionKey,
} from "@/lib/memorial-sections";
import {
  DEFAULT_PORTRAIT_SIZE,
  normalizePortraitSize,
  PORTRAIT_SIZE_OPTIONS,
  type PortraitSize,
} from "@/lib/portrait-size";
import {
  DEFAULT_PORTRAIT_BACKDROP,
  DEFAULT_PORTRAIT_FRAME_STYLE,
  DEFAULT_PORTRAIT_GARLAND_STYLE,
  DEFAULT_PORTRAIT_GESTURE_PLACEMENT,
  DEFAULT_PORTRAIT_RICH_DECOR,
  DEFAULT_PORTRAIT_SHAPE,
  normalizePortraitBackdrop,
  normalizePortraitFrameStyle,
  normalizePortraitGarlandStyle,
  normalizePortraitGesturePlacement,
  normalizePortraitRichDecor,
  normalizePortraitShape,
  PORTRAIT_BACKDROP_OPTIONS,
  PORTRAIT_FRAME_STYLE_OPTIONS,
  PORTRAIT_GARLAND_STYLE_OPTIONS,
  PORTRAIT_GESTURE_OPTIONS,
  PORTRAIT_SHAPE_OPTIONS,
  type PortraitBackdrop,
  type PortraitFrameStyle,
  type PortraitGarlandStyle,
  type PortraitGesturePlacement,
  type PortraitShape,
} from "@/lib/portrait-cover";

type BookCoverMode = "profile" | "media" | "none";

function fileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "jpg";
}

function normalizeCoverMode(raw?: string | null): BookCoverMode {
  if (raw === "media" || raw === "none" || raw === "profile") return raw;
  return "profile";
}

export default function EditMemorialPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<MediaItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [sectionOrder, setSectionOrder] = useState<MemorialSectionKey[]>(
    normalizeSectionOrder(null)
  );
  const [sectionExpanded, setSectionExpanded] = useState<
    Record<MemorialSectionKey, boolean>
  >(DEFAULT_MEMORIAL_SECTION_EXPANDED);
  const [deathNotice, setDeathNotice] = useState<DeathNoticeConfig>({});
  const [deathNoticeUploading, setDeathNoticeUploading] = useState(false);
  const [funeralVideos, setFuneralVideos] = useState<FuneralVideoItem[]>([]);
  const [portraitSize, setPortraitSize] =
    useState<PortraitSize>(DEFAULT_PORTRAIT_SIZE);
  const [portraitShape, setPortraitShape] =
    useState<PortraitShape>(DEFAULT_PORTRAIT_SHAPE);
  const [portraitFrameStyle, setPortraitFrameStyle] =
    useState<PortraitFrameStyle>(DEFAULT_PORTRAIT_FRAME_STYLE);
  const [portraitGarlandStyle, setPortraitGarlandStyle] =
    useState<PortraitGarlandStyle>(DEFAULT_PORTRAIT_GARLAND_STYLE);
  const [portraitGesturePlacement, setPortraitGesturePlacement] =
    useState<PortraitGesturePlacement>(DEFAULT_PORTRAIT_GESTURE_PLACEMENT);
  const [portraitRichDecor, setPortraitRichDecor] = useState(
    DEFAULT_PORTRAIT_RICH_DECOR
  );
  const [portraitBackdrop, setPortraitBackdrop] = useState<PortraitBackdrop>(
    DEFAULT_PORTRAIT_BACKDROP
  );
  const [bookCoverMode, setBookCoverMode] =
    useState<BookCoverMode>("profile");
  const [bookCoverMediaId, setBookCoverMediaId] = useState("");
  const [bookCoverBottomMediaId, setBookCoverBottomMediaId] = useState("");

  const load = useCallback(() => {
    Promise.all([
      api.memorials.get(id),
      api.media.list(id).catch(() => [] as MediaItem[]),
    ])
      .then(([m, media]) => {
        setMemorial(m);
        setSectionOrder(normalizeSectionOrder(m.bookSectionOrder));
        setSectionExpanded(
          normalizeSectionExpanded(m.bookConfig?.sectionExpanded)
        );
        setDeathNotice(m.bookConfig?.deathNotice ?? {});
        setFuneralVideos(m.bookConfig?.funeralVideos ?? []);
        setPortraitSize(normalizePortraitSize(m.portraitSize));
        setPortraitShape(normalizePortraitShape(m.portraitShape));
        setPortraitFrameStyle(
          normalizePortraitFrameStyle(m.portraitFrameStyle)
        );
        setPortraitGarlandStyle(
          normalizePortraitGarlandStyle(
            m.portraitGarlandStyle,
            m.portraitGarland
          )
        );
        setPortraitGesturePlacement(
          normalizePortraitGesturePlacement(m.portraitGesturePlacement)
        );
        setPortraitRichDecor(normalizePortraitRichDecor(m.portraitRichDecor));
        setPortraitBackdrop(normalizePortraitBackdrop(m.portraitBackdrop));
        setBookCoverMode(normalizeCoverMode(m.bookCoverMode));
        setBookCoverMediaId(m.bookCoverMediaId ?? "");
        setBookCoverBottomMediaId(m.bookCoverBottomMediaId ?? "");
        setGalleryPhotos(
          media.filter((item) => item.mediaType === "photo" && item.approved)
        );
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load memorial")
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  function moveSection(index: number, direction: -1 | 1) {
    setSectionOrder((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoUploading(true);
    setError(null);
    try {
      const { fileKey, uploadUrl } = await api.memorials.presignProfilePhoto(id, {
        contentType: file.type,
        fileSize: file.size,
        fileExtension: fileExtension(file.name),
      });

      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!uploadRes.ok) throw new Error("Upload to storage failed");

      const updated = await api.memorials.confirmProfilePhoto(id, fileKey);
      setMemorial(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo");
    } finally {
      setPhotoUploading(false);
      e.target.value = "";
    }
  }

  async function handleCoverImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    slot: "top" | "bottom" = "top"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverUploading(true);
    setError(null);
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
        caption: slot === "top" ? "Book cover (top)" : "Book cover (bottom)",
        privacyLevel: "public",
      });
      const finalMediaId = saved.mediaId || mediaId;
      await api.media.approve(id, finalMediaId, true);
      const media = await api.media.list(id).catch(() => [] as MediaItem[]);
      setGalleryPhotos(
        media.filter((item) => item.mediaType === "photo" && item.approved)
      );
      setBookCoverMode("media");
      if (slot === "top") {
        setBookCoverMediaId(finalMediaId);
      } else {
        setBookCoverBottomMediaId(finalMediaId);
      }
      // Persist immediately so View as book shows it even before clicking Save.
      await api.memorials
        .update(id, {
          bookCoverMode: "media",
          ...(slot === "top"
            ? { bookCoverMediaId: finalMediaId }
            : { bookCoverBottomMediaId: finalMediaId }),
        })
        .catch(() => undefined);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload cover image"
      );
    } finally {
      setCoverUploading(false);
      e.target.value = "";
    }
  }

  async function handleClearOrDeleteCover(
    slot: "top" | "bottom",
    deleteFile: boolean
  ) {
    const targetId =
      slot === "top" ? bookCoverMediaId : bookCoverBottomMediaId;
    if (!targetId) return;
    if (
      deleteFile &&
      !window.confirm("Delete this cover photo from the memorial?")
    ) {
      return;
    }
    setError(null);
    try {
      if (slot === "top") setBookCoverMediaId("");
      else setBookCoverBottomMediaId("");
      if (deleteFile) {
        await api.media.remove(id, targetId);
        setGalleryPhotos((prev) => prev.filter((p) => p.mediaId !== targetId));
        if (slot === "top" && bookCoverBottomMediaId === targetId) {
          setBookCoverBottomMediaId("");
        }
        if (slot === "bottom" && bookCoverMediaId === targetId) {
          setBookCoverMediaId("");
        }
      }
      await api.memorials.update(id, {
        ...(slot === "top"
          ? { bookCoverMediaId: "" }
          : { bookCoverBottomMediaId: "" }),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remove cover image"
      );
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData(e.currentTarget);

    try {
      const payload = {
        fullName: fd.get("full_name"),
        tamilName: fd.get("tamil_name") || undefined,
        knownAs: fd.get("known_as") || undefined,
        gender: (fd.get("gender") as string) || undefined,
        siblingOrder: fd.get("sibling_order")
          ? Number(fd.get("sibling_order"))
          : undefined,
        privacyLevel: (fd.get("privacy_level") as string) || undefined,
        village: fd.get("village") || undefined,
        dateOfBirth: fd.get("date_of_birth") || undefined,
        dateOfPassing: fd.get("date_of_passing") || undefined,
        biography: fd.get("biography") || undefined,
        lifeHistory: fd.get("life_history") || undefined,
        bookSectionOrder: sectionOrder,
        bookConfig: {
          ...(memorial?.bookConfig ?? {}),
          sectionExpanded,
          deathNotice,
          funeralVideos: funeralVideos.filter((v) => v.url.trim().length > 0),
        },
        portraitSize,
        portraitShape,
        portraitFrameStyle,
        portraitGarland: portraitGarlandStyle !== "none",
        portraitGarlandStyle,
        portraitGesturePlacement,
        portraitRichDecor,
        portraitBackdrop,
        bookCoverMode,
        bookCoverMediaId:
          bookCoverMode === "media" ? bookCoverMediaId || "" : "",
        bookCoverBottomMediaId:
          bookCoverMode === "media" ? bookCoverBottomMediaId || "" : "",
      };
      const updated = await api.memorials.update(id, payload);

      // If the API silently drops new cover fields (old App Runner deploy),
      // surface that instead of looking like Save worked.
      const shapeSaved =
        normalizePortraitShape(updated.portraitShape) === portraitShape;
      const frameSaved =
        normalizePortraitFrameStyle(updated.portraitFrameStyle) ===
        portraitFrameStyle;
      const garlandSaved =
        normalizePortraitGarlandStyle(
          updated.portraitGarlandStyle,
          updated.portraitGarland
        ) === portraitGarlandStyle;
      const backdropSaved =
        normalizePortraitBackdrop(updated.portraitBackdrop) ===
        portraitBackdrop;
      if (!shapeSaved || !frameSaved || !garlandSaved || !backdropSaved) {
        setMemorial(updated);
        setError(
          "Cover style did not save on the server. Redeploy the Kalvettu API (App Runner) so portrait shape, frame, garland, and backdrop fields are accepted, then save again."
        );
        setLoading(false);
        return;
      }

      router.push(`/memorial/${updated.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setLoading(false);
    }
  }

  if (!memorial && !error) {
    return <p className="p-6 text-stone-500">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-xl p-4 sm:p-6">
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <MemorialAdminTabs memorialId={id} active="edit" />

      <SectionTitle
        title="Edit memorial"
        subtitle={memorial?.fullName ?? "Update details and profile photo"}
      />

      {memorial && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="space-y-4 border-b border-stone-100 pb-5">
            <p className="text-sm font-medium text-stone-700">Profile photo</p>
            <div className="flex items-center gap-4">
              {memorial.profilePhotoUrl ? (
                <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-gold-200">
                  <Image
                    src={memorial.profilePhotoUrl}
                    alt={memorial.fullName}
                    width={80}
                    height={80}
                    className="h-full w-full object-cover"
                    unoptimized
                  />
                </div>
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-maroon-100 font-serif text-2xl text-maroon-700">
                  {memorial.fullName.charAt(0)}
                </div>
              )}
              <div>
                <label className="inline-block cursor-pointer rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 hover:bg-cream-50">
                  {photoUploading ? "Uploading…" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={photoUploading}
                    onChange={handlePhotoChange}
                  />
                </label>
                <p className="mt-2 text-xs text-stone-500">
                  JPEG, PNG, WebP or GIF
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="portrait_size"
                className="block text-sm font-medium text-stone-700"
              >
                Memorial photo size on public page
              </label>
              <select
                id="portrait_size"
                value={portraitSize}
                onChange={(e) =>
                  setPortraitSize(normalizePortraitSize(e.target.value))
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
              >
                {PORTRAIT_SIZE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-stone-500">
                Half A3 is about 21 cm across. Smaller sizes work better on
                phones; the page still scales down on narrow screens.
              </p>
            </div>

            <div className="space-y-4 border-t border-stone-100 pt-4">
              <div>
                <p className="text-sm font-medium text-stone-700">
                  Cover photo style
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Saved with the memorial when you click Save changes below.
                </p>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-700">
                  Shape
                </legend>
                {PORTRAIT_SHAPE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-start gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="radio"
                      name="portrait_shape"
                      className="mt-1"
                      checked={portraitShape === opt.value}
                      onChange={() => setPortraitShape(opt.value)}
                    />
                    <span>
                      <span className="font-medium">{opt.label}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {opt.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-700">
                  Photo frame
                </legend>
                {PORTRAIT_FRAME_STYLE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-start gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="radio"
                      name="portrait_frame_style"
                      className="mt-1"
                      checked={portraitFrameStyle === opt.value}
                      onChange={() => setPortraitFrameStyle(opt.value)}
                    />
                    <span>
                      <span className="font-medium">{opt.label}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {opt.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-700">
                  Flower garland
                </legend>
                {PORTRAIT_GARLAND_STYLE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-start gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="radio"
                      name="portrait_garland_style"
                      className="mt-1"
                      checked={portraitGarlandStyle === opt.value}
                      onChange={() => setPortraitGarlandStyle(opt.value)}
                    />
                    <span>
                      <span className="font-medium">{opt.label}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {opt.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <label className="flex cursor-pointer items-start gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={portraitRichDecor}
                  onChange={(e) => setPortraitRichDecor(e.target.checked)}
                />
                <span>
                  <span className="font-medium">
                    Photo-real garland &amp; taller lamps
                  </span>
                  <span className="mt-0.5 block text-xs text-stone-500">
                    Use richer flower and brass lamp images instead of simple
                    drawings
                  </span>
                </span>
              </label>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-700">
                  Background
                </legend>
                {PORTRAIT_BACKDROP_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-start gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="radio"
                      name="portrait_backdrop"
                      className="mt-1"
                      checked={portraitBackdrop === opt.value}
                      onChange={() => setPortraitBackdrop(opt.value)}
                    />
                    <span>
                      <span className="font-medium">{opt.label}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {opt.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-700">
                  Care gestures
                </legend>
                {PORTRAIT_GESTURE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-start gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="radio"
                      name="portrait_gesture_placement"
                      className="mt-1"
                      checked={portraitGesturePlacement === opt.value}
                      onChange={() => setPortraitGesturePlacement(opt.value)}
                    />
                    <span>
                      <span className="font-medium">{opt.label}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {opt.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </div>

            <div className="space-y-3 border-t border-stone-100 pt-4">
              <p className="text-sm font-medium text-stone-700">
                Book cover image (Page 1)
              </p>
              <p className="text-xs text-stone-500">
                Upload a cover image for Page 1 of View as book (e.g. a
                God&apos;s picture). The memorial person&apos;s photo with lamps
                and garlands stays on the memorial page and appears on Page 3 of
                the book.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-100">
                  <span>
                    {coverUploading
                      ? "Uploading…"
                      : "Upload top cover image"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={coverUploading}
                    onChange={(e) => void handleCoverImageUpload(e, "top")}
                    className="sr-only"
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50">
                  <span>
                    {coverUploading
                      ? "Uploading…"
                      : "Upload bottom cover image"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={coverUploading}
                    onChange={(e) => void handleCoverImageUpload(e, "bottom")}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="space-y-2">
                {(
                  [
                    {
                      value: "media" as const,
                      label: "Use uploaded / gallery cover image",
                    },
                    {
                      value: "profile" as const,
                      label: "Use memorial profile photo",
                    },
                    { value: "none" as const, label: "No cover image" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-center gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="radio"
                      name="book_cover_mode"
                      checked={bookCoverMode === opt.value}
                      onChange={() => setBookCoverMode(opt.value)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
              {bookCoverMode === "media" && (() => {
                const topPhoto = galleryPhotos.find(
                  (p) => p.mediaId === bookCoverMediaId
                );
                const bottomPhoto = galleryPhotos.find(
                  (p) => p.mediaId === bookCoverBottomMediaId
                );
                return (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {/* Top half slot */}
                    <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50/60 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-stone-700">
                          Top half cover image
                        </p>
                        {bookCoverMediaId && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleClearOrDeleteCover("top", false)
                              }
                              className="text-xs text-stone-500 underline hover:text-stone-700"
                            >
                              Clear
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleClearOrDeleteCover("top", true)
                              }
                              className="text-xs text-red-600 underline hover:text-red-700"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                      {topPhoto?.fileUrl ? (
                        <Image
                          src={topPhoto.fileUrl}
                          alt="Top cover preview"
                          width={240}
                          height={160}
                          className="h-32 w-full rounded-md border border-stone-200 bg-white object-contain"
                          unoptimized
                        />
                      ) : (
                        <p className="flex h-32 items-center justify-center rounded-md border border-dashed border-stone-300 bg-white text-xs text-stone-400">
                          No top image selected
                        </p>
                      )}
                      {galleryPhotos.length > 0 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-maroon-700 hover:underline">
                            Choose from gallery ({galleryPhotos.length})
                          </summary>
                          <div className="mt-2 grid grid-cols-3 gap-1.5">
                            {galleryPhotos.map((photo) => (
                              <button
                                key={`top-${photo.mediaId}`}
                                type="button"
                                onClick={() => setBookCoverMediaId(photo.mediaId)}
                                className={`overflow-hidden rounded border-2 ${
                                  bookCoverMediaId === photo.mediaId
                                    ? "border-maroon-600"
                                    : "border-stone-200 hover:border-maroon-300"
                                }`}
                              >
                                {photo.fileUrl ? (
                                  <Image
                                    src={photo.fileUrl}
                                    alt={photo.caption || "Gallery photo"}
                                    width={80}
                                    height={80}
                                    className="aspect-square w-full object-cover"
                                    unoptimized
                                  />
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>

                    {/* Bottom half slot */}
                    <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50/60 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-stone-700">
                          Bottom half cover image
                        </p>
                        {bookCoverBottomMediaId && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleClearOrDeleteCover("bottom", false)
                              }
                              className="text-xs text-stone-500 underline hover:text-stone-700"
                            >
                              Clear
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleClearOrDeleteCover("bottom", true)
                              }
                              className="text-xs text-red-600 underline hover:text-red-700"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                      {bottomPhoto?.fileUrl ? (
                        <Image
                          src={bottomPhoto.fileUrl}
                          alt="Bottom cover preview"
                          width={240}
                          height={160}
                          className="h-32 w-full rounded-md border border-stone-200 bg-white object-contain"
                          unoptimized
                        />
                      ) : (
                        <p className="flex h-32 items-center justify-center rounded-md border border-dashed border-stone-300 bg-white text-xs text-stone-400">
                          No bottom image selected
                        </p>
                      )}
                      {galleryPhotos.length > 0 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-maroon-700 hover:underline">
                            Choose from gallery ({galleryPhotos.length})
                          </summary>
                          <div className="mt-2 grid grid-cols-3 gap-1.5">
                            {galleryPhotos.map((photo) => (
                              <button
                                key={`bottom-${photo.mediaId}`}
                                type="button"
                                onClick={() =>
                                  setBookCoverBottomMediaId(photo.mediaId)
                                }
                                className={`overflow-hidden rounded border-2 ${
                                  bookCoverBottomMediaId === photo.mediaId
                                    ? "border-maroon-600"
                                    : "border-stone-200 hover:border-maroon-300"
                                }`}
                              >
                                {photo.fileUrl ? (
                                  <Image
                                    src={photo.fileUrl}
                                    alt={photo.caption || "Gallery photo"}
                                    width={80}
                                    height={80}
                                    className="aspect-square w-full object-cover"
                                    unoptimized
                                  />
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          <FormInput
            label="Full name"
            name="full_name"
            required
            defaultValue={memorial.fullName}
          />
          <FormInput
            label="Tamil name"
            name="tamil_name"
            defaultValue={memorial.tamilName ?? ""}
          />
          <FormInput
            label="Known as"
            name="known_as"
            defaultValue={memorial.knownAs ?? ""}
          />
          <div className="space-y-1.5">
            <label htmlFor="gender" className="block text-sm font-medium text-stone-700">
              Gender
            </label>
            <select
              id="gender"
              name="gender"
              defaultValue={memorial.gender ?? ""}
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              <option value="">Not specified</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            <p className="text-xs text-stone-500">
              Used on the family tree to label the partner as Wife or Husband.
            </p>
          </div>
          <FormInput
            label="Birth order among siblings"
            name="sibling_order"
            type="number"
            min={1}
            defaultValue={
              memorial.siblingOrder != null ? String(memorial.siblingOrder) : "1"
            }
          />
          <p className="-mt-2 text-xs text-stone-500">
            1 = eldest. Controls where the memorial person sits among siblings in
            the family tree (left, centre, or right).
          </p>
          <div className="space-y-1.5">
            <label htmlFor="privacy_level" className="block text-sm font-medium text-stone-700">
              Public visibility
            </label>
            <select
              id="privacy_level"
              name="privacy_level"
              defaultValue={memorial.privacyLevel ?? "public"}
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              <option value="public">Public — anyone can view the memorial page</option>
              <option value="family">Family only — hidden from public page</option>
              <option value="private">Private — hidden from public page</option>
            </select>
          </div>
          <FormInput
            label="Village"
            name="village"
            defaultValue={memorial.village ?? ""}
          />
          <FormInput
            label="Date of birth"
            name="date_of_birth"
            type="date"
            defaultValue={memorial.dateOfBirth ?? ""}
          />
          <FormInput
            label="Date of passing"
            name="date_of_passing"
            type="date"
            defaultValue={memorial.dateOfPassing ?? ""}
          />
          <TextAreaInput
            label="Biography"
            name="biography"
            rows={4}
            defaultValue={memorial.biography ?? ""}
          />
          <TextAreaInput
            label="Life history"
            name="life_history"
            rows={6}
            defaultValue={memorial.lifeHistory ?? ""}
          />

          <div className="rounded-xl border border-stone-200 bg-cream-50/80 p-4">
            <p className="text-sm font-medium text-stone-800">
              Memorial page section order &amp; expand/collapse defaults
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Controls the order of sections on the public memorial page and in
              book view, and whether each section starts expanded or collapsed
              when the page loads. Use ↑ ↓ to rearrange, then save.
            </p>
            <ol className="mt-3 space-y-2">
              {sectionOrder.map((key, index) => (
                <li
                  key={key}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2"
                >
                  <span className="w-5 shrink-0 text-xs text-stone-400">
                    {index + 1}.
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-stone-800">
                    {MEMORIAL_SECTION_LABELS[key]}
                  </span>
                  <select
                    aria-label={`${MEMORIAL_SECTION_LABELS[key]} initial state`}
                    value={sectionExpanded[key] ? "expanded" : "collapsed"}
                    onChange={(e) =>
                      setSectionExpanded((prev) => ({
                        ...prev,
                        [key]: e.target.value === "expanded",
                      }))
                    }
                    className="rounded border border-stone-200 bg-cream-50/60 px-2 py-1 text-xs text-stone-700"
                  >
                    <option value="expanded">Expanded on load</option>
                    <option value="collapsed">Collapsed on load</option>
                  </select>
                  <div className="flex shrink-0 flex-col gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move ${MEMORIAL_SECTION_LABELS[key]} up`}
                      disabled={index === 0}
                      onClick={() => moveSection(index, -1)}
                      className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${MEMORIAL_SECTION_LABELS[key]} down`}
                      disabled={index === sectionOrder.length - 1}
                      onClick={() => moveSection(index, 1)}
                      className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-stone-200 bg-cream-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-stone-800">
                  Death Notice Page (மரண அறிவித்தல்)
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  Display the death notice sent to newspapers or media on a dedicated shareable page.
                </p>
              </div>
              {memorial?.slug && (
                <Link
                  href={`/memorial/${memorial.slug}/death-notice`}
                  target="_blank"
                  className="rounded-lg border border-maroon-300 bg-white px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
                >
                  Open Death Notice page ↗
                </Link>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={Boolean(deathNotice.enabled)}
                onChange={(e) =>
                  setDeathNotice((prev) => ({
                    ...prev,
                    enabled: e.target.checked,
                  }))
                }
                className="rounded border-stone-300 text-maroon-700"
              />
              Enable public Death Notice page
            </label>
            {deathNotice.enabled && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs text-stone-700">
                    Heading
                    <input
                      type="text"
                      value={deathNotice.heading ?? ""}
                      onChange={(e) =>
                        setDeathNotice((prev) => ({
                          ...prev,
                          heading: e.target.value,
                        }))
                      }
                      placeholder="மரண அறிவித்தல் · Death Notice"
                      className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs text-stone-700">
                    Media / Newspaper name (optional)
                    <input
                      type="text"
                      value={deathNotice.mediaOutlet ?? ""}
                      onChange={(e) =>
                        setDeathNotice((prev) => ({
                          ...prev,
                          mediaOutlet: e.target.value,
                        }))
                      }
                      placeholder="e.g. Virakesari, TamilMirror, Lankasri"
                      className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>
                <label className="block text-xs text-stone-700">
                  Death notice text (Tamil / English)
                  <textarea
                    rows={5}
                    value={deathNotice.body ?? ""}
                    onChange={(e) =>
                      setDeathNotice((prev) => ({
                        ...prev,
                        body: e.target.value,
                      }))
                    }
                    placeholder="Paste the death notice text sent to media…"
                    className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50">
                    {deathNoticeUploading
                      ? "Uploading…"
                      : deathNotice.imageMediaId
                        ? "Replace notice image"
                        : "Upload media notice image (optional)"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={deathNoticeUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        setDeathNoticeUploading(true);
                        setError(null);
                        try {
                          const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
                          const contentType = (file.type || "").split(";")[0].trim() || "image/jpeg";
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
                          if (!put.ok) throw new Error("Upload failed");
                          const saved = await api.media.confirm(id, {
                            mediaId,
                            fileKey,
                            mediaType: "photo",
                            contentType,
                            fileSize: file.size,
                            fileExtension: ext,
                            caption: `${KALVETTU_ASSET_CAPTION_PREFIX}Death notice`,
                            privacyLevel: "public",
                          });
                          const finalId = saved.mediaId || mediaId;
                          await api.media.approve(id, finalId, true).catch(() => {});
                          setDeathNotice((prev) => ({ ...prev, imageMediaId: finalId }));
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Could not upload notice image");
                        } finally {
                          setDeathNoticeUploading(false);
                        }
                      }}
                    />
                  </label>
                  {deathNotice.imageMediaId && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeathNotice((prev) => ({ ...prev, imageMediaId: undefined }))
                      }
                      className="text-xs text-red-600 underline"
                    >
                      Remove image
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-stone-200 bg-cream-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-stone-800">
                  Funeral Live Stream &amp; Recorded Videos (YouTube / Stream)
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  Paste a YouTube Live link for the funeral service or add past recorded videos so family and friends can watch directly on the memorial page or on YouTube.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFuneralVideos((prev) => [
                    ...prev,
                    {
                      id: `vid-${Date.now()}`,
                      title: prev.length === 0 ? "Funeral Service Live Stream" : "Recorded Service Video",
                      url: "",
                      kind: prev.length === 0 ? "livestream" : "recording",
                    },
                  ])
                }
                className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
              >
                + Add Live Stream / Video
              </button>
            </div>

            {funeralVideos.length === 0 ? (
              <p className="text-xs text-stone-500">
                No live stream or video links added yet.
              </p>
            ) : (
              <div className="space-y-3">
                {funeralVideos.map((vid, idx) => (
                  <div
                    key={vid.id}
                    className="space-y-2 rounded-lg border border-stone-200 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={vid.kind}
                        onChange={(e) =>
                          setFuneralVideos((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    kind: e.target.value as "livestream" | "recording",
                                  }
                                : item
                            )
                          )
                        }
                        className="rounded border border-stone-300 bg-cream-50/60 px-2 py-1 text-xs font-medium text-stone-800"
                      >
                        <option value="livestream">Live Stream (Funeral Service)</option>
                        <option value="recording">Past / Recorded Video</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setFuneralVideos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs text-red-600 underline"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="block text-xs text-stone-700">
                        Title
                        <input
                          type="text"
                          value={vid.title}
                          onChange={(e) =>
                            setFuneralVideos((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: e.target.value } : item
                              )
                            )
                          }
                          placeholder="e.g. Final Rites Live Stream"
                          className="mt-1 w-full rounded border border-stone-300 px-2.5 py-1.5 text-sm"
                        />
                      </label>
                      <label className="block text-xs text-stone-700">
                        Date / Time (optional)
                        <input
                          type="text"
                          value={vid.scheduledAt ?? ""}
                          onChange={(e) =>
                            setFuneralVideos((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, scheduledAt: e.target.value } : item
                              )
                            )
                          }
                          placeholder="e.g. Sunday 14 Dec, 10:00 AM AEDT"
                          className="mt-1 w-full rounded border border-stone-300 px-2.5 py-1.5 text-sm"
                        />
                      </label>
                    </div>

                    <label className="block text-xs text-stone-700">
                      YouTube or Live Stream URL
                      <input
                        type="url"
                        value={vid.url}
                        onChange={(e) =>
                          setFuneralVideos((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, url: e.target.value } : item
                            )
                          )
                        }
                        placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                        className="mt-1 w-full rounded border border-stone-300 px-2.5 py-1.5 text-sm"
                      />
                    </label>

                    <label className="block text-xs text-stone-700">
                      Short note (optional)
                      <input
                        type="text"
                        value={vid.note ?? ""}
                        onChange={(e) =>
                          setFuneralVideos((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, note: e.target.value } : item
                            )
                          )
                        }
                        placeholder="e.g. Stream begins 15 minutes before the service"
                        className="mt-1 w-full rounded border border-stone-300 px-2.5 py-1.5 text-sm"
                      />
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-maroon-700 py-2.5 text-white disabled:opacity-50"
          >
            {loading ? "Saving…" : "Save changes"}
          </button>
        </form>
      )}

      {!memorial && error && <p className="mt-4 text-sm text-red-600">{error}</p>}
    </div>
  );
}
