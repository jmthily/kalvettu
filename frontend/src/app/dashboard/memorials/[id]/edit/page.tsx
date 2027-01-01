"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { fileExtension } from "@/lib/file-hash";
import { uploadMedia } from "@/lib/upload-media";
import { moveItem } from "@/lib/move-item";
import { FormInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { EditPortraitSection } from "@/components/dashboard/edit/EditPortraitSection";
import { EditIdentitySection } from "@/components/dashboard/edit/EditIdentitySection";
import { TransferMemorialOwnerSection } from "@/components/dashboard/edit/TransferMemorialOwnerSection";
import { EditSectionOrderSection } from "@/components/dashboard/edit/EditSectionOrderSection";
import { EditDeathNoticeSection } from "@/components/dashboard/edit/EditDeathNoticeSection";
import { EditFuneralVideosSection } from "@/components/dashboard/edit/EditFuneralVideosSection";
import type { MediaItem, Memorial } from "@/lib/types";
import type { DeathNoticeConfig, FuneralVideoItem } from "@/lib/kalvettu-book-config";
import { KALVETTU_ASSET_CAPTION_PREFIX } from "@/lib/book-cover";
import { getPlan, memorialHasFeature } from "@/lib/plans";
import {
  MEMORIAL_TIMEZONE_OPTIONS,
  toDateInputValue,
} from "@/lib/utils";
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
import { DashboardShell } from "@/components/dashboard/DashboardShell";

type BookCoverMode = "profile" | "media" | "none";

function normalizeCoverMode(raw?: string | null): BookCoverMode {
  if (raw === "media" || raw === "none" || raw === "profile") return raw;
  return "profile";
}

export default function EditMemorialPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [entitlementFeatures, setEntitlementFeatures] = useState<string[]>([]);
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
  const [portraitBottomFlowers, setPortraitBottomFlowers] = useState(false);
  const [portraitScalePct, setPortraitScalePct] = useState(100);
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
      api.billing.entitlements(id).catch(() => null),
    ])
      .then(([m, media, ent]) => {
        setMemorial(m);
        setEntitlementFeatures(
          Array.isArray(ent?.features) ? (ent.features as string[]) : []
        );
        setSectionOrder(normalizeSectionOrder(m.bookSectionOrder));
        setSectionExpanded(
          normalizeSectionExpanded(m.bookConfig?.sectionExpanded)
        );
        setDeathNotice(m.bookConfig?.deathNotice ?? {});
        setFuneralVideos(m.bookConfig?.funeralVideos ?? []);
        setPortraitBottomFlowers(Boolean(m.bookConfig?.portraitBottomFlowers));
        setPortraitScalePct(m.bookConfig?.portraitScalePct ?? 100);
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
    setSectionOrder((prev) => moveItem(prev, index, direction));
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
      const { mediaId, saved } = await uploadMedia(id, file, {
        mediaType: "photo",
        contentType,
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

    if (deathNotice.enabled) {
      const hasHeading = Boolean(
        deathNotice.headingTamil?.trim() ||
          deathNotice.headingEnglish?.trim() ||
          deathNotice.headingOther?.trim() ||
          deathNotice.heading?.trim()
      );
      if (!hasHeading) {
        setError("Please enter at least one Death Notice heading (Tamil, English, or another language).");
        setLoading(false);
        return;
      }
    }

    try {
      // Send only the bookConfig keys this form owns. The API merges them into
      // the stored Kalvettu design so Edit Memorial does not re-post the full book.
      const canPremiumDeathNoticeNow = memorialHasFeature(
        memorial,
        "deathNotice",
        entitlementFeatures
      );
      const noticeToSave = canPremiumDeathNoticeNow
        ? deathNotice
        : {
            enabled: deathNotice.enabled,
            heading: deathNotice.heading,
            headingTamil: deathNotice.headingTamil,
            headingEnglish: deathNotice.headingEnglish,
            headingOther: deathNotice.headingOther,
            body: deathNotice.body,
            showOtherKalvettu: deathNotice.showOtherKalvettu,
          };
      const canFuneralVideosNow = memorialHasFeature(
        memorial,
        "funeralVideos",
        entitlementFeatures
      );
      const canPortraitDecorNow = memorialHasFeature(
        memorial,
        "portraitDecor",
        entitlementFeatures
      );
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
        dateOfBirth: toDateInputValue(String(fd.get("date_of_birth") || "")) || undefined,
        dateOfPassing:
          toDateInputValue(String(fd.get("date_of_passing") || "")) || undefined,
        timezone: (fd.get("timezone") as string) || undefined,
        bookSectionOrder: sectionOrder,
        bookConfig: {
          sectionExpanded,
          deathNotice: noticeToSave,
          ...(canFuneralVideosNow
            ? {
                funeralVideos: funeralVideos.filter(
                  (v) => v.url.trim().length > 0
                ),
              }
            : {}),
          portraitBottomFlowers,
          portraitScalePct,
        },
        portraitSize,
        portraitShape,
        ...(canPortraitDecorNow
          ? {
              portraitFrameStyle,
              portraitGarland: portraitGarlandStyle !== "none",
              portraitGarlandStyle,
              portraitGesturePlacement,
              portraitRichDecor,
              portraitBackdrop,
            }
          : {}),
      };
      const updated = await api.memorials.update(id, payload);

      // If the API silently drops new cover fields (old App Runner deploy),
      // surface that instead of looking like Save worked.
      const shapeSaved =
        normalizePortraitShape(updated.portraitShape) === portraitShape;
      const frameSaved =
        !canPortraitDecorNow ||
        normalizePortraitFrameStyle(updated.portraitFrameStyle) ===
          portraitFrameStyle;
      const garlandSaved =
        !canPortraitDecorNow ||
        normalizePortraitGarlandStyle(
          updated.portraitGarlandStyle,
          updated.portraitGarland
        ) === portraitGarlandStyle;
      const backdropSaved =
        !canPortraitDecorNow ||
        normalizePortraitBackdrop(updated.portraitBackdrop) === portraitBackdrop;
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

  const canPremiumDeathNotice = memorialHasFeature(
    memorial,
    "deathNotice",
    entitlementFeatures
  );
  const canDeathNotice =
    canPremiumDeathNotice ||
    memorialHasFeature(memorial, "basicDeathNotice", entitlementFeatures);
  const canFuneralVideos = memorialHasFeature(
    memorial,
    "funeralVideos",
    entitlementFeatures
  );
  const canPortraitDecor = memorialHasFeature(
    memorial,
    "portraitDecor",
    entitlementFeatures
  );
  const canSectionDefaults = memorialHasFeature(
    memorial,
    "sectionExpandDefaults",
    entitlementFeatures
  );

  return (
    <DashboardShell>
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <MemorialAdminTabs memorialId={id} active="edit" plan={memorial?.plan} />

      <SectionTitle
        title="Edit memorial"
        subtitle={memorial?.fullName ?? "Update details and profile photo"}
      />

      {memorial?.planStatus === "pending_payment" && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-medium">Payment pending</p>
          <p className="mt-1">
            Your <strong>{getPlan(memorial.plan).name}</strong> package is waiting
            for Stripe payment. Complete checkout on{" "}
            <Link
              href={`/dashboard/memorials/${id}/billing`}
              className="font-medium underline"
            >
              Billing
            </Link>
            .
          </p>
        </div>
      )}

      {memorial && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <p className="text-xs text-stone-600">
            Current package: <strong>{getPlan(memorial.plan).name}</strong>
            {memorial.planStatus
              ? ` · ${memorial.planStatus.replace("_", " ")}`
              : ""}
            . Plan and payment are on{" "}
            <Link
              href={`/dashboard/memorials/${id}/billing`}
              className="text-maroon-700 underline"
            >
              Billing
            </Link>
            .
          </p>
          <EditPortraitSection
            memorial={memorial}
            photoUploading={photoUploading}
            handlePhotoChange={handlePhotoChange}
            canPortraitDecor={canPortraitDecor}
            style={{
              size: portraitSize,
              shape: portraitShape,
              frameStyle: portraitFrameStyle,
              garlandStyle: portraitGarlandStyle,
              richDecor: portraitRichDecor,
              backdrop: portraitBackdrop,
              gesturePlacement: portraitGesturePlacement,
              bottomFlowers: portraitBottomFlowers,
              scalePct: portraitScalePct,
            }}
            setters={{
              setSize: setPortraitSize,
              setShape: setPortraitShape,
              setFrameStyle: setPortraitFrameStyle,
              setGarlandStyle: setPortraitGarlandStyle,
              setRichDecor: setPortraitRichDecor,
              setBackdrop: setPortraitBackdrop,
              setGesturePlacement: setPortraitGesturePlacement,
              setBottomFlowers: setPortraitBottomFlowers,
              setScalePct: setPortraitScalePct,
            }}
          />

          <EditIdentitySection memorial={memorial} />

          <TransferMemorialOwnerSection
            memorialId={id}
            memorial={memorial}
            onTransferred={load}
          />

          <EditSectionOrderSection
            sectionOrder={sectionOrder}
            sectionExpanded={sectionExpanded}
            setSectionExpanded={setSectionExpanded}
            moveSection={moveSection}
            canSectionDefaults={canSectionDefaults}
          />

          <EditDeathNoticeSection
            id={id}
            memorial={memorial}
            deathNotice={deathNotice}
            setDeathNotice={setDeathNotice}
            deathNoticeUploading={deathNoticeUploading}
            setDeathNoticeUploading={setDeathNoticeUploading}
            canDeathNotice={canDeathNotice}
            canPremiumDeathNotice={canPremiumDeathNotice}
            setError={setError}
          />

          <EditFuneralVideosSection
            id={id}
            funeralVideos={funeralVideos}
            setFuneralVideos={setFuneralVideos}
            canFuneralVideos={canFuneralVideos}
          />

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
    </DashboardShell>
  );
}
