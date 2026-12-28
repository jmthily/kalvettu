"use client";

import Link from "next/link";
import type { FuneralVideoItem } from "@/lib/kalvettu-book-config";
import type { Dispatch, SetStateAction } from "react";

export type EditFuneralVideosSectionProps = {
  id: string;
  funeralVideos: FuneralVideoItem[];
  setFuneralVideos: Dispatch<SetStateAction<FuneralVideoItem[]>>;
  canFuneralVideos: boolean;
};

export function EditFuneralVideosSection({
  id,
  funeralVideos,
  setFuneralVideos,
  canFuneralVideos,
}: EditFuneralVideosSectionProps) {

  return (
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
              {!canFuneralVideos ? (
                <Link
                  href={`/dashboard/memorials/${id}/billing`}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900"
                >
                  Needs Kalvettu plan
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setFuneralVideos((prev) => [
                      ...prev,
                      {
                        id: `vid-${Date.now()}`,
                        title:
                          prev.length === 0
                            ? "Funeral Service Live Stream"
                            : "Recorded Service Video",
                        url: "",
                        kind: prev.length === 0 ? "livestream" : "recording",
                      },
                    ])
                  }
                  className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50"
                >
                  + Add Live Stream / Video
                </button>
              )}
            </div>

            {!canFuneralVideos ? (
              <p className="text-xs text-stone-500">
                Upgrade to the Kalvettu or Legacy plan to add live streams and recorded videos.
              </p>
            ) : funeralVideos.length === 0 ? (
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
  );
}
