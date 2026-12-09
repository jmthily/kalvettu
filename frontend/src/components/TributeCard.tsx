"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Tribute } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { TributeContent } from "@/components/TributeContent";

type ReactionKind = "like" | "prayer";

function storageKey(tributeId: string): string {
  return `kalvettu:tribute-react:${tributeId}`;
}

export function TributeCard({ tribute }: { tribute: Tribute }) {
  const [likes, setLikes] = useState(tribute.likesCount ?? 0);
  const [prayers, setPrayers] = useState(tribute.prayersCount ?? 0);
  const [reacted, setReacted] = useState<{ like?: boolean; prayer?: boolean }>(
    {}
  );
  const [busy, setBusy] = useState<ReactionKind | null>(null);

  useEffect(() => {
    setLikes(tribute.likesCount ?? 0);
    setPrayers(tribute.prayersCount ?? 0);
  }, [tribute.likesCount, tribute.prayersCount]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(tribute.tributeId));
      if (raw) setReacted(JSON.parse(raw));
    } catch {
      /* ignore storage errors */
    }
  }, [tribute.tributeId]);

  async function handleReact(kind: ReactionKind) {
    if (busy || reacted[kind]) return;
    setBusy(kind);
    // Optimistic update
    if (kind === "like") setLikes((n) => n + 1);
    else setPrayers((n) => n + 1);
    const nextReacted = { ...reacted, [kind]: true };
    setReacted(nextReacted);
    try {
      localStorage.setItem(
        storageKey(tribute.tributeId),
        JSON.stringify(nextReacted)
      );
    } catch {
      /* ignore */
    }
    try {
      const res = await api.tributes.react(
        tribute.memorialId,
        tribute.tributeId,
        kind
      );
      setLikes(res.likesCount);
      setPrayers(res.prayersCount);
    } catch {
      // Keep optimistic UI if API is not yet redeployed, or revert? Keep count quiet.
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      data-speak-block
      className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-cream-50 p-3 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-2">
        <div className="min-w-0 flex-1">
          {tribute.name && (
            <p className="break-words font-medium text-maroon-800">
              Tribute from {tribute.name}
            </p>
          )}
          {tribute.relationship && (
            <p className="break-words text-sm text-stone-500">
              {tribute.relationship}
            </p>
          )}
          {tribute.location && (
            <p className="break-words text-sm text-stone-500">
              📍 {tribute.location}
            </p>
          )}
        </div>
        <time className="shrink-0 text-xs text-stone-400">
          {formatDate(tribute.createdAt)}
        </time>
      </div>
      <div className="min-w-0">
        <TributeContent content={tribute.message} />
      </div>
      <div className="no-print mt-4 flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-3">
        <button
          type="button"
          disabled={Boolean(reacted.like) || busy !== null}
          onClick={() => void handleReact("like")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
            reacted.like
              ? "border-rose-300 bg-rose-50 text-rose-800"
              : "border-stone-200 bg-white text-stone-700 hover:border-rose-200 hover:bg-rose-50/60"
          }`}
          aria-label="Like this tribute"
        >
          <span aria-hidden>❤️</span>
          <span>Like</span>
          {likes > 0 && <span className="tabular-nums text-stone-500">{likes}</span>}
        </button>
        <button
          type="button"
          disabled={Boolean(reacted.prayer) || busy !== null}
          onClick={() => void handleReact("prayer")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
            reacted.prayer
              ? "border-amber-300 bg-amber-50 text-amber-900"
              : "border-stone-200 bg-white text-stone-700 hover:border-amber-200 hover:bg-amber-50/60"
          }`}
          aria-label="Offer a prayer for this tribute"
        >
          <span aria-hidden>🙏</span>
          <span>Prayer</span>
          {prayers > 0 && (
            <span className="tabular-nums text-stone-500">{prayers}</span>
          )}
        </button>
      </div>
    </div>
  );
}
