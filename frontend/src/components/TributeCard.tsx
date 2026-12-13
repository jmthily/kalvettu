"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Tribute } from "@/lib/types";
import type { TributeBookPageStyle } from "@/lib/kalvettu-book-config";
import { formatDate } from "@/lib/utils";
import { TributeContent } from "@/components/TributeContent";

type ReactionKind = "like" | "prayer";

function storageKey(tributeId: string): string {
  return `kalvettu:tribute-react:${tributeId}`;
}

export function TributeCard({
  tribute,
  bookPart,
  contentOverride,
  bookStyle,
  backgroundUrl,
  bookMode = false,
}: {
  tribute: Tribute;
  /** Present when rendered inside the A5 book view (1-page or 2-page tribute leaf). */
  bookPart?: { part: 1 | 2; totalParts: 1 | 2 };
  /** Sliced message HTML/text for multi-page book rendering. */
  contentOverride?: string;
  /** Kalvettu book leaf styling (from Manage tributes). */
  bookStyle?: TributeBookPageStyle;
  /** Resolved background image URL for the leaf. */
  backgroundUrl?: string | null;
  /** Compact book leaf (no like/prayer chrome). */
  bookMode?: boolean;
}) {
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
      /* keep optimistic UI */
    } finally {
      setBusy(null);
    }
  }

  const isContinuation = bookPart?.part === 2;
  const hasNextPart = bookPart?.part === 1 && bookPart.totalParts === 2;
  const displayContent = contentOverride ?? tribute.message;
  const fromName =
    bookStyle?.fromName?.trim() || tribute.name?.trim() || "";
  const showMeta = bookStyle?.showMeta !== false;
  const columns = bookStyle?.columns ?? 1;
  const fontSize = bookStyle?.fontSize;
  const bgOpacity = bookStyle?.backgroundOpacity ?? 0.22;
  const bgFit = bookStyle?.backgroundFit === "contain" ? "contain" : "cover";

  return (
    <div
      data-speak-block
      className={`relative min-w-0 overflow-hidden ${
        bookMode
          ? "h-full rounded-none border-0 bg-transparent p-0 shadow-none"
          : "rounded-xl border border-stone-200 bg-cream-50 p-3 shadow-sm sm:p-4"
      }`}
    >
      {bookMode && backgroundUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={backgroundUrl}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{
            objectFit: bgFit,
            opacity: bgOpacity,
          }}
        />
      )}
      <div className={`relative z-[1] ${bookMode ? "flex h-full flex-col p-1" : ""}`}>
        {isContinuation ? (
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-stone-200/70 pb-1.5 text-xs text-stone-500">
            <span className="truncate font-medium text-maroon-800">
              {fromName ? `Continued · ${fromName}` : "Continued"}
            </span>
            <span className="shrink-0 text-[11px] text-stone-400">
              Page 2 of 2
            </span>
          </div>
        ) : (
          <div className="mb-2.5 flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-2">
            <div className="min-w-0 flex-1">
              {fromName && (
                <p className="break-words font-medium text-maroon-800">
                  Tribute from {fromName}
                </p>
              )}
              {showMeta && tribute.relationship && (
                <p className="break-words text-xs text-stone-500 sm:text-sm">
                  {tribute.relationship}
                </p>
              )}
              {showMeta && tribute.location && (
                <p className="break-words text-xs text-stone-500 sm:text-sm">
                  📍 {tribute.location}
                </p>
              )}
            </div>
            {showMeta && (
              <time className="shrink-0 text-xs text-stone-400">
                {formatDate(tribute.createdAt)}
              </time>
            )}
          </div>
        )}
        <div
          className="min-w-0 flex-1"
          style={{
            ...(fontSize ? { fontSize: `${fontSize}px` } : {}),
            ...(columns > 1
              ? {
                  columnCount: columns,
                  columnGap: "0.85rem",
                  columnRule: "1px solid rgba(214, 197, 160, 0.55)",
                }
              : {}),
          }}
        >
          <TributeContent content={displayContent} />
        </div>
        {hasNextPart ? (
          <p className="mt-3 text-right text-[11px] italic text-stone-400">
            Continued on next page →
          </p>
        ) : bookMode ? null : (
          <div className="no-print mt-3 flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-2.5">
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
              {likes > 0 && (
                <span className="tabular-nums text-stone-500">{likes}</span>
              )}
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
        )}
      </div>
    </div>
  );
}
