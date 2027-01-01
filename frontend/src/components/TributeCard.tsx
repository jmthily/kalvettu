"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { api } from "@/lib/api";
import type { Tribute } from "@/lib/types";
import type { TributeBookPageStyle } from "@/lib/kalvettu-book-config";
import { formatDate } from "@/lib/utils";
import { TributeContent } from "@/components/TributeContent";
import { tributeBodyScope } from "@/lib/translation-scope";
import { TributeViewScale } from "@/components/TributeViewScale";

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
  fillLeaf = true,
  imageOnly = false,
  fitMedia = false,
}: {
  tribute: Tribute;
  /** Present when rendered inside the A5 book view, including continuation leaves. */
  bookPart?: { part: number; totalParts: number };
  /** Sliced message HTML/text for multi-page book rendering. */
  contentOverride?: string;
  /** Kalvettu book leaf styling (from Manage tributes). */
  bookStyle?: TributeBookPageStyle;
  /** Resolved background image URL for the leaf. */
  backgroundUrl?: string | null;
  /** Compact book leaf (no like/prayer chrome). */
  bookMode?: boolean;
  /** When false, the card keeps its natural height so shared leaves can stack. */
  fillLeaf?: boolean;
  /** Photo-only book leaf: the image fills the remaining A5 space. */
  imageOnly?: boolean;
  /** Book leaf with a photo and a recording. */
  fitMedia?: boolean;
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

  const isContinuation = (bookPart?.part ?? 1) > 1;
  const hasNextPart = Boolean(
    bookPart && bookPart.part < bookPart.totalParts
  );
  const displayContent = contentOverride ?? tribute.message;
  const fromName =
    bookStyle?.fromName?.trim() || tribute.name?.trim() || "";
  const fromLayout = bookStyle?.fromLayout ?? "inline";
  const fromAlign = bookStyle?.fromAlign ?? "left";
  const showMeta = bookStyle?.showMeta !== false;
  const showRelationship = bookStyle?.showRelationship !== false;
  const showLocation = bookStyle?.showLocation !== false;
  const showDate = bookStyle?.showDate !== false;
  const metaLayout = bookStyle?.metaLayout ?? "inline";
  const fontSize = bookStyle?.fontSize;
  const fromFontSize =
    bookStyle?.fromFontSize ??
    (fontSize ? Math.max(5, Math.round(fontSize * 1.05 * 2) / 2) : undefined);
  const metaFontSize =
    bookStyle?.metaFontSize ??
    (fontSize ? Math.max(4, Math.round(fontSize * 0.85 * 2) / 2) : undefined);
  const bgOpacity = bookStyle?.backgroundOpacity ?? 0.22;
  const bgFit = bookStyle?.backgroundFit === "contain" ? "contain" : "cover";

  const metaParts: string[] = [];
  if (showMeta && showRelationship && tribute.relationship?.trim()) {
    metaParts.push(tribute.relationship.trim());
  }
  if (showMeta && showLocation && tribute.location?.trim()) {
    metaParts.push(
      bookMode ? tribute.location.trim() : `📍 ${tribute.location.trim()}`
    );
  }
  const dateLabel =
    showMeta && showDate ? formatDate(tribute.createdAt) : null;
  const hasMeta =
    showMeta && (metaParts.length > 0 || Boolean(dateLabel));
  const inlineMeta = [...metaParts, ...(dateLabel ? [dateLabel] : [])].join(
    " · "
  );
  const fromOffsetX = bookStyle?.fromOffsetX ?? 0;
  const fromOffsetY = bookStyle?.fromOffsetY ?? 0;
  const metaOffsetX = bookStyle?.metaOffsetX ?? 0;
  const metaOffsetY = bookStyle?.metaOffsetY ?? 0;
  const bodyOffsetX = bookStyle?.bodyOffsetX ?? 0;
  const bodyOffsetY = bookStyle?.bodyOffsetY ?? 0;

  function nudgeStyle(x: number, y: number): CSSProperties | undefined {
    if (!x && !y) return undefined;
    return { transform: `translate(${x}px, ${y}px)` };
  }

  const bookBodySize = fontSize && fontSize > 0 ? fontSize : 1;
  const fromStyle: CSSProperties = {
    ...(fromFontSize
      ? {
          fontSize: bookMode
            ? `${fromFontSize / bookBodySize}em`
            : `${fromFontSize}px`,
        }
      : {}),
    textAlign: fromAlign,
    ...nudgeStyle(fromOffsetX, fromOffsetY),
  };
  const metaStyle: CSSProperties = {
    ...(metaFontSize
      ? {
          fontSize: bookMode
            ? `${metaFontSize / bookBodySize}em`
            : `${metaFontSize}px`,
        }
      : {}),
    ...nudgeStyle(metaOffsetX, metaOffsetY),
  };
  const bodyNudge = nudgeStyle(bodyOffsetX, bodyOffsetY);

  function renderFromHeading() {
    if (!fromName) return null;
    if (fromLayout === "nameOnly") {
      return (
        <p className="break-words font-bold text-maroon-800" style={fromStyle}>
          {fromName}
        </p>
      );
    }
    if (fromLayout === "stack") {
      return (
        <div style={fromStyle}>
          <p className="break-words font-bold text-maroon-800">Tribute from</p>
          <p className="break-words font-bold text-maroon-800">{fromName}</p>
        </div>
      );
    }
    return (
      <p className="break-words font-bold text-maroon-800" style={fromStyle}>
        Tribute from {fromName}
      </p>
    );
  }

  function renderMetaBlock() {
    if (!hasMeta) return null;
    if (metaLayout === "beside") {
      return (
        <p
          className="max-w-[55%] shrink-0 text-right leading-snug text-stone-500"
          style={metaStyle}
        >
          {inlineMeta}
        </p>
      );
    }
    if (metaLayout === "stack") {
      return (
        <div style={metaStyle}>
          {metaParts.map((part) => (
            <p key={part} className="break-words leading-snug text-stone-500">
              {part}
            </p>
          ))}
          {dateLabel && (
            <time className="leading-snug text-stone-400">{dateLabel}</time>
          )}
        </div>
      );
    }
    return (
      <p
        className="mt-0.5 break-words leading-snug text-stone-500"
        style={metaStyle}
      >
        {inlineMeta}
      </p>
    );
  }

  return (
    <div
      data-speak-block
      className={`relative min-w-0 ${
        bookMode
          ? fillLeaf
            ? "h-full overflow-hidden rounded-none border-0 bg-transparent p-0 shadow-none"
            : "h-auto overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none"
          : "overflow-visible rounded-xl border border-stone-200 bg-cream-50 p-3 shadow-sm sm:p-4"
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
      <div
        className={`relative z-[1] ${
          bookMode
            ? `flex flex-col p-1 ${fillLeaf ? "h-full" : ""}`
            : ""
        }`}
      >
        {(() => {
          const tributeBody = (
            <>
              {isContinuation ? (
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-stone-200/70 pb-1.5 text-xs text-stone-500">
                  <span className="truncate font-bold text-maroon-800">
                    {fromName ? `Continued · ${fromName}` : "Continued"}
                  </span>
                  <span className="shrink-0 text-[11px] text-stone-400">
                    Page {bookPart?.part} of {bookPart?.totalParts}
                  </span>
                </div>
              ) : metaLayout === "beside" ? (
                <div className="mb-2.5 flex items-start justify-between gap-2 border-b border-stone-200/50 pb-1.5">
                  <div className="min-w-0 flex-1">{renderFromHeading()}</div>
                  {renderMetaBlock()}
                </div>
              ) : (
                <div className="mb-2.5 flex flex-col gap-0.5">
                  {renderFromHeading()}
                  {renderMetaBlock()}
                </div>
              )}
              <div
                className={`min-w-0 flex-1 ${
                  imageOnly || fitMedia ? "flex min-h-0 flex-col" : ""
                }`}
                style={{
                  ...(fontSize
                    ? { fontSize: bookMode ? "1em" : `${fontSize}px` }
                    : {}),
                  ...bodyNudge,
                }}
              >
                <TributeContent
                  content={displayContent}
                  fillImages={imageOnly}
                  fitMedia={fitMedia}
                  showTranslate={!bookMode}
                  translateCacheScope={tributeBodyScope(
                    tribute.memorialId,
                    tribute.tributeId
                  )}
                />
              </div>
            </>
          );
          return bookMode ? (
            tributeBody
          ) : (
            <TributeViewScale tributeId={tribute.tributeId}>
              {tributeBody}
            </TributeViewScale>
          );
        })()}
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
