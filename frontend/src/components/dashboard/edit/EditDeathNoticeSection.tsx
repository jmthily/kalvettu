"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { uploadMedia } from "@/lib/upload-media";
import { KALVETTU_ASSET_CAPTION_PREFIX } from "@/lib/book-cover";
import type { DeathNoticeConfig } from "@/lib/kalvettu-book-config";
import type { Memorial } from "@/lib/types";
import type { Dispatch, SetStateAction } from "react";

export type EditDeathNoticeSectionProps = {
  id: string;
  memorial: Memorial;
  deathNotice: DeathNoticeConfig;
  setDeathNotice: Dispatch<SetStateAction<DeathNoticeConfig>>;
  deathNoticeUploading: boolean;
  setDeathNoticeUploading: Dispatch<SetStateAction<boolean>>;
  canDeathNotice: boolean;
  canPremiumDeathNotice: boolean;
  setError: Dispatch<SetStateAction<string | null>>;
};

export function EditDeathNoticeSection({
  id,
  memorial,
  deathNotice,
  setDeathNotice,
  deathNoticeUploading,
  setDeathNoticeUploading,
  canDeathNotice,
  canPremiumDeathNotice,
  setError,
}: EditDeathNoticeSectionProps) {

  return (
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
              {!canDeathNotice && (
                <Link
                  href={`/dashboard/memorials/${id}/billing`}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900"
                >
                  Open Billing
                </Link>
              )}
              {canDeathNotice && memorial?.slug && (
                <Link
                  href={`/memorial/${memorial.slug}/death-notice`}
                  target="_blank"
                  className="rounded-lg border border-maroon-300 bg-white px-3 py-1 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
                >
                  Open Death Notice page ↗
                </Link>
              )}
            </div>
            {!canDeathNotice ? (
              <p className="text-xs text-stone-500">
                Basic death notice is included on every package. Open Billing if
                this memorial cannot save a death notice yet.
              </p>
            ) : (
              <>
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
                <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700">
                  <input
                    type="checkbox"
                    checked={deathNotice.showOtherKalvettu !== false}
                    onChange={(e) =>
                      setDeathNotice((prev) => ({
                        ...prev,
                        showOtherKalvettu: e.target.checked,
                      }))
                    }
                    className="rounded border-stone-300 text-maroon-700"
                  />
                  Show other Kalvettu memorial pages (rotating links at bottom of Death Notice)
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs text-stone-700">
                    Heading — Tamil
                    <input
                      type="text"
                      value={deathNotice.headingTamil ?? ""}
                      onChange={(e) =>
                        setDeathNotice((prev) => ({
                          ...prev,
                          headingTamil: e.target.value,
                        }))
                      }
                      placeholder="மரண அறிவித்தல்"
                      className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs text-stone-700">
                    Heading — English
                    <input
                      type="text"
                      value={deathNotice.headingEnglish ?? ""}
                      onChange={(e) =>
                        setDeathNotice((prev) => ({
                          ...prev,
                          headingEnglish: e.target.value,
                        }))
                      }
                      placeholder="Death Notice"
                      className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs text-stone-700">
                    Heading — Other language
                    <input
                      type="text"
                      value={deathNotice.headingOther ?? ""}
                      onChange={(e) =>
                        setDeathNotice((prev) => ({
                          ...prev,
                          headingOther: e.target.value,
                        }))
                      }
                      placeholder="Optional (e.g. Sinhala / French)"
                      className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-stone-500">
                  At least one heading is required when the Death Notice page is enabled.
                </p>
                {canPremiumDeathNotice ? (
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
                ) : (
                  <p className="text-xs text-stone-500">
                    Remembrance includes a basic death notice. Newspaper name,
                    photos, and PDF uploads are part of Premium death notice.
                  </p>
                )}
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
                {canPremiumDeathNotice ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50">
                      {deathNoticeUploading
                        ? "Uploading…"
                        : "Upload media notice image(s) or PDF"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        multiple
                        className="hidden"
                        disabled={deathNoticeUploading}
                        onChange={async (e) => {
                          const files = Array.from(e.target.files ?? []);
                          e.target.value = "";
                          if (files.length === 0) return;
                          setDeathNoticeUploading(true);
                          setError(null);
                          try {
                            const uploadedIds: string[] = [];
                            for (const file of files) {
                              const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
                              const isPdf = file.type === "application/pdf" || ext === "pdf";
                              const contentType = isPdf
                                ? "application/pdf"
                                : (file.type || "").split(";")[0].trim() || "image/jpeg";
                              const mediaType = isPdf ? "document" : "photo";
                              const { mediaId, saved } = await uploadMedia(id, file, {
                                mediaType,
                                contentType,
                                fileExtension: isPdf ? "pdf" : ext,
                                caption: `${KALVETTU_ASSET_CAPTION_PREFIX}Death notice`,
                                privacyLevel: "public",
                                uploadError: () => "Upload failed",
                              });
                              const finalId = saved.mediaId || mediaId;
                              await api.media.approve(id, finalId, true).catch(() => {});
                              uploadedIds.push(finalId);
                            }
                            setDeathNotice((prev) => {
                              const existing = [
                                ...(prev.imageMediaIds ?? []),
                                ...(prev.imageMediaId ? [prev.imageMediaId] : []),
                              ];
                              const merged = [...new Set([...existing, ...uploadedIds])];
                              return {
                                ...prev,
                                imageMediaId: undefined,
                                imageMediaIds: merged,
                              };
                            });
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Could not upload notice image");
                          } finally {
                            setDeathNoticeUploading(false);
                          }
                        }}
                      />
                    </label>
                    {(() => {
                      const ids = [
                        ...(deathNotice.imageMediaIds ?? []),
                        ...(deathNotice.imageMediaId ? [deathNotice.imageMediaId] : []),
                      ];
                      if (ids.length === 0) return null;
                      return (
                        <span className="text-xs text-stone-600">
                          {ids.length} notice image{ids.length === 1 ? "" : "s"} attached
                        </span>
                      );
                    })()}
                  </div>
                  {(() => {
                    const ids = [
                      ...new Set([
                        ...(deathNotice.imageMediaIds ?? []),
                        ...(deathNotice.imageMediaId ? [deathNotice.imageMediaId] : []),
                      ]),
                    ];
                    if (ids.length === 0) return null;
                    return (
                      <div className="flex flex-wrap gap-2">
                        {ids.map((imgId, idx) => (
                          <span
                            key={imgId}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-700"
                          >
                            Notice image {idx + 1}
                            <button
                              type="button"
                              onClick={() =>
                                setDeathNotice((prev) => ({
                                  ...prev,
                                  imageMediaId: prev.imageMediaId === imgId ? undefined : prev.imageMediaId,
                                  imageMediaIds: (prev.imageMediaIds ?? []).filter((x) => x !== imgId),
                                }))
                              }
                              className="text-red-600 hover:underline"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                ) : null}
              </div>
            )}
              </>
            )}
          </div>
  );
}
