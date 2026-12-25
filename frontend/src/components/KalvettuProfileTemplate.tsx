"use client";

import { useState } from "react";
import type { MediaItem, Memorial } from "@/lib/types";
import {
  LEFT_BIRTH_LABEL_OPTIONS,
  RIGHT_PASSING_LABEL_OPTIONS,
  normalizePageNumberPosition,
  resolvedProfileTemplate,
  type InnerCoverConfig,
  type KalvettuPageFrameId,
  type ProfileLampStyle,
  type ProfilePageTemplate,
} from "@/lib/kalvettu-book-config";
import { KalvettuBookLeafPreview } from "@/components/KalvettuCoverDesigner";
import {
  PORTRAIT_FLOWERS_SRC,
  PORTRAIT_INCENSE_HOLDER_SRC,
  PORTRAIT_LAMP_SRC,
  PORTRAIT_SHORT_LAMP_SRC,
  portraitGarlandSrc,
} from "@/lib/portrait-cover";

function memorialPhotoOptions(media: MediaItem[]): MediaItem[] {
  return media.filter(
    (item) =>
      item.mediaType === "photo" &&
      item.approved &&
      item.fileUrl &&
      !item.caption?.startsWith("[kalvettu-book]")
  );
}

export function resolveProfileTemplatePhoto(
  photoRef: string | undefined,
  memorial: Pick<Memorial, "profilePhotoUrl">,
  media: MediaItem[]
): string | null {
  if (!photoRef || photoRef === "profile") {
    return memorial.profilePhotoUrl ?? null;
  }
  if (photoRef.startsWith("media:")) {
    const id = photoRef.slice("media:".length);
    return media.find((item) => item.mediaId === id)?.fileUrl ?? null;
  }
  return photoRef;
}

export function KalvettuProfileTemplateView({
  memorial,
  media,
  innerCover,
  dates,
}: {
  memorial: Pick<
    Memorial,
    "fullName" | "tamilName" | "profilePhotoUrl" | "village"
  >;
  media: MediaItem[];
  innerCover?: InnerCoverConfig | null;
  dates?: { birth?: string; passing?: string };
}) {
  const template = resolvedProfileTemplate(innerCover, dates);
  const photoUrl = resolveProfileTemplatePhoto(
    template.photoRef,
    memorial,
    media
  );
  const lampSrc =
    template.lampStyle === "short"
      ? PORTRAIT_SHORT_LAMP_SRC
      : PORTRAIT_LAMP_SRC;
  const showLamps = template.lampStyle !== "none";
  const garlandSrc =
    template.garlandStyle === "none"
      ? null
      : portraitGarlandSrc(template.garlandStyle);

  return (
    <div className="kalvettu-profile-leaf">
      <div className="kalvettu-profile-leaf__name">
        <h2>{memorial.fullName}</h2>
        {memorial.tamilName && <p lang="ta">{memorial.tamilName}</p>}
      </div>

      <div className="kalvettu-profile-leaf__stage">
        {showLamps && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={lampSrc}
            alt=""
            aria-hidden
            className={`kalvettu-profile-leaf__lamp kalvettu-profile-leaf__lamp--${template.lampStyle}`}
          />
        )}
        <div
          className={`kalvettu-profile-leaf__portrait kalvettu-profile-leaf__portrait--${template.shape}`}
        >
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt={memorial.fullName}
              className="kalvettu-profile-leaf__photo"
            />
          ) : (
            <div className="kalvettu-profile-leaf__photo-empty">Choose a photo</div>
          )}
          {garlandSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={garlandSrc}
              alt=""
              aria-hidden
              className={`kalvettu-profile-leaf__garland kalvettu-profile-leaf__garland--${template.garlandStyle}`}
            />
          )}
        </div>
        {showLamps && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={lampSrc}
            alt=""
            aria-hidden
            className={`kalvettu-profile-leaf__lamp kalvettu-profile-leaf__lamp--${template.lampStyle}`}
          />
        )}
      </div>

      {(template.leftDate ||
        template.rightDate ||
        template.leftLabel ||
        template.rightLabel) && (
        <div className="kalvettu-profile-leaf__dates">
          <div>
            <p lang="ta">{template.leftLabel}</p>
            {template.leftDate && <span>{template.leftDate}</span>}
          </div>
          <div>
            <p lang="ta">{template.rightLabel}</p>
            {template.rightDate && <span>{template.rightDate}</span>}
          </div>
        </div>
      )}

      {template.venba.trim() ? (
        <p className="kalvettu-profile-leaf__venba" lang="ta">
          {template.venba}
        </p>
      ) : (
        memorial.village && (
          <p className="kalvettu-profile-leaf__village">{memorial.village}</p>
        )
      )}

      {(template.showFlowers || template.showIncense) && (
        <div className="kalvettu-profile-leaf__offerings">
          {template.showFlowers ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={PORTRAIT_FLOWERS_SRC}
              alt=""
              aria-hidden
              className="kalvettu-profile-leaf__flowers"
            />
          ) : (
            <span />
          )}
          {template.showIncense ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={PORTRAIT_INCENSE_HOLDER_SRC}
              alt=""
              aria-hidden
              className="kalvettu-profile-leaf__incense"
            />
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}

export function KalvettuProfileTemplateEditor({
  memorial,
  media,
  innerCover,
  dates,
  pageFrame = "classic",
  onChange,
}: {
  memorial: Memorial;
  media: MediaItem[];
  innerCover: InnerCoverConfig;
  dates?: { birth?: string; passing?: string };
  pageFrame?: KalvettuPageFrameId;
  onChange: (next: InnerCoverConfig) => void;
}) {
  const template = resolvedProfileTemplate(innerCover, dates);
  const photos = memorialPhotoOptions(media);
  const [previewOpen, setPreviewOpen] = useState(false);

  function patchTemplate(patch: Partial<ProfilePageTemplate>) {
    onChange({
      ...innerCover,
      layoutSource: "template",
      profileTemplate: { ...template, ...patch },
      pageNumberPosition:
        patch.pageNumberPosition ?? template.pageNumberPosition,
      leftLabel: patch.leftLabel ?? innerCover.leftLabel,
      leftDate: patch.leftDate ?? innerCover.leftDate,
      rightLabel: patch.rightLabel ?? innerCover.rightLabel,
      rightDate: patch.rightDate ?? innerCover.rightDate,
      thithiVenba: patch.venba ?? innerCover.thithiVenba,
    });
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
      <div className="space-y-2">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="rounded-lg border border-maroon-300 bg-white px-2.5 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
          >
            Preview
          </button>
        </div>
        <div className="mx-auto aspect-[148/210] w-full max-w-[22rem] overflow-hidden rounded-lg border border-stone-200 bg-cream-50 shadow-sm">
          <KalvettuProfileTemplateView
            memorial={memorial}
            media={media}
            innerCover={{ ...innerCover, profileTemplate: template }}
            dates={dates}
          />
        </div>
        <KalvettuBookLeafPreview
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          pageFrame={pageFrame}
          pageNumberPosition={template.pageNumberPosition}
          folio="03"
        >
          <div className="kalvettu-profile-leaf-wrap h-full w-full">
            <KalvettuProfileTemplateView
              memorial={memorial}
              media={media}
              innerCover={{ ...innerCover, profileTemplate: template }}
              dates={dates}
            />
          </div>
        </KalvettuBookLeafPreview>
      </div>
      <div className="space-y-3 text-xs">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-stone-700">Memorial photo</span>
          <select
            value={template.photoRef}
            onChange={(e) => patchTemplate({ photoRef: e.target.value })}
            className="rounded border border-stone-300 bg-white px-2 py-1.5"
          >
            <option value="profile">Profile photo</option>
            {photos.map((photo, index) => {
              const label =
                photo.caption?.replace(/^\[kalvettu-book\]\s*/i, "").trim() ||
                `Photo ${index + 1}`;
              return (
                <option key={photo.mediaId} value={`media:${photo.mediaId}`}>
                  {label.length > 36 ? `${label.slice(0, 34)}…` : label}
                </option>
              );
            })}
          </select>
        </label>

        <div>
          <span className="font-medium text-stone-700">Profile shape</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {(
              [
                ["square", "Square"],
                ["rectangle", "Rectangle"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => patchTemplate({ shape: value })}
                className={`rounded-lg px-2.5 py-1 ${
                  template.shape === value
                    ? "bg-maroon-700 text-white"
                    : "border border-stone-300 text-stone-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="font-medium text-stone-700">Lamps</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {(
              [
                ["none", "No lamps"],
                ["tall", "Tall lamps"],
                ["short", "Short lamps"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  patchTemplate({ lampStyle: value as ProfileLampStyle })
                }
                className={`rounded-lg px-2.5 py-1 ${
                  template.lampStyle === value
                    ? "bg-maroon-700 text-white"
                    : "border border-stone-300 text-stone-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="font-medium text-stone-700">Flower garland</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {(
              [
                ["none", "No garland"],
                ["thin", "Thin garland"],
                ["thick", "Flower garland"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => patchTemplate({ garlandStyle: value })}
                className={`rounded-lg px-2.5 py-1 ${
                  template.garlandStyle === value
                    ? "bg-maroon-700 text-white"
                    : "border border-stone-300 text-stone-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <label className="inline-flex items-center gap-1.5 text-stone-700">
            <input
              type="checkbox"
              checked={template.showIncense}
              onChange={(e) => patchTemplate({ showIncense: e.target.checked })}
              className="accent-maroon-700"
            />
            Incense stick
          </label>
          <label className="inline-flex items-center gap-1.5 text-stone-700">
            <input
              type="checkbox"
              checked={template.showFlowers}
              onChange={(e) => patchTemplate({ showFlowers: e.target.checked })}
              className="accent-maroon-700"
            />
            Flowers
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="font-medium text-stone-700">Left label</span>
            <select
              value={template.leftLabel}
              onChange={(e) => patchTemplate({ leftLabel: e.target.value })}
              className="rounded border border-stone-300 bg-white px-2 py-1.5"
            >
              {!LEFT_BIRTH_LABEL_OPTIONS.some(
                (opt) => opt.value === template.leftLabel
              ) && (
                <option value={template.leftLabel}>{template.leftLabel}</option>
              )}
              {LEFT_BIRTH_LABEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-stone-700">Right label</span>
            <select
              value={template.rightLabel}
              onChange={(e) => patchTemplate({ rightLabel: e.target.value })}
              className="rounded border border-stone-300 bg-white px-2 py-1.5"
            >
              {!RIGHT_PASSING_LABEL_OPTIONS.some(
                (opt) => opt.value === template.rightLabel
              ) && (
                <option value={template.rightLabel}>{template.rightLabel}</option>
              )}
              {RIGHT_PASSING_LABEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-stone-700">Left date</span>
            <input
              type="text"
              value={template.leftDate}
              onChange={(e) => patchTemplate({ leftDate: e.target.value })}
              className="rounded border border-stone-300 px-2 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-stone-700">Right date</span>
            <input
              type="text"
              value={template.rightDate}
              onChange={(e) => patchTemplate({ rightDate: e.target.value })}
              className="rounded border border-stone-300 px-2 py-1.5"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-medium text-stone-700">திதி வெண்பா</span>
          <textarea
            value={template.venba}
            onChange={(e) => patchTemplate({ venba: e.target.value })}
            rows={4}
            className="rounded border border-stone-300 px-2 py-1.5"
            lang="ta"
          />
        </label>

        <div>
          <span className="font-medium text-stone-700">Page number</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {(
              [
                ["bottom", "Bottom (default)"],
                ["top", "Top"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  patchTemplate({
                    pageNumberPosition: normalizePageNumberPosition(value),
                  })
                }
                className={`rounded-lg px-2.5 py-1 ${
                  template.pageNumberPosition === value
                    ? "bg-maroon-700 text-white"
                    : "border border-stone-300 text-stone-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
