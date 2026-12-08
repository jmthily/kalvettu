"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import type { CareGesture, CareGestureKind } from "@/lib/types";
import { CARE_GESTURE_META } from "@/lib/care-gestures";
import {
  normalizePortraitSize,
  portraitSizeCm,
  type PortraitSize,
} from "@/lib/portrait-size";
import { formatDate } from "@/lib/utils";

type Burst = {
  id: string;
  gesture: CareGestureKind;
};

type PlacedGesture = {
  entry: CareGesture;
  x: number;
  y: number;
  delay: number;
  ring: number;
};

/** Max icons per ring before starting another concentric ring. */
const MAX_PER_RING = 18;
const RING_RADII = [40, 48, 56] as const;

function placeAllGestures(care: CareGesture[]): PlacedGesture[] {
  const approved = care
    .filter((c) => c.approved !== false)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  if (approved.length === 0) return [];

  const ringCount = Math.min(
    RING_RADII.length,
    Math.max(1, Math.ceil(approved.length / MAX_PER_RING))
  );
  const perRing = Math.ceil(approved.length / ringCount);

  return approved.map((entry, i) => {
    const ring = Math.min(ringCount - 1, Math.floor(i / perRing));
    const indexInRing = i - ring * perRing;
    const countInRing = Math.min(
      perRing,
      approved.length - ring * perRing
    );
    const angleDeg = -90 + (indexInRing * 360) / Math.max(countInRing, 1);
    const angleRad = (angleDeg * Math.PI) / 180;
    const r = RING_RADII[ring] ?? RING_RADII[RING_RADII.length - 1];
    return {
      entry,
      x: Math.cos(angleRad) * r,
      y: Math.sin(angleRad) * r,
      delay: (i % 8) * 0.28,
      ring,
    };
  });
}

/**
 * Memorial portrait with outer gesture ring(s).
 * Size is admin-controlled (sm–xl); xl ≈ half of A3 (21 cm).
 * All approved gestures are shown (multiple rings when needed); hover
 * reveals name, gesture, note, and date.
 */
export function MemorialPortraitGestures({
  photoUrl,
  name,
  care,
  burstGesture,
  burstNonce = 0,
  size,
}: {
  photoUrl?: string | null;
  name: string;
  care: CareGesture[];
  /** Fires a one-shot fly-in when a visitor just sent this gesture. */
  burstGesture?: CareGestureKind | null;
  /** Bump to replay burst for the same gesture kind. */
  burstNonce?: number;
  /** Admin preset: sm | md | lg | xl */
  size?: PortraitSize | string | null;
}) {
  const [burst, setBurst] = useState<Burst | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const preset = normalizePortraitSize(size);
  const cm = portraitSizeCm(preset);
  /** Ratio vs largest preset (21cm) so smaller sizes stay visibly distinct when scaled to fit. */
  const ratio = cm / 21;

  useEffect(() => {
    if (!burstGesture || !burstNonce) return;
    const id = `burst-${burstNonce}`;
    setBurst({ id, gesture: burstGesture });
    const t = window.setTimeout(() => setBurst(null), 2800);
    return () => window.clearTimeout(t);
  }, [burstGesture, burstNonce]);

  const placed = useMemo(() => placeAllGestures(care), [care]);
  const active = placed.find((p) => p.entry.careId === activeId) ?? null;

  return (
    <div
      id="memorial-portrait"
      className="memorial-portrait relative mx-auto"
      data-portrait-size={preset}
      style={
        {
          ["--portrait-size"]: `${cm}cm`,
          ["--portrait-ratio"]: String(ratio),
        } as CSSProperties
      }
    >
      <div
        className="memorial-portrait__ring pointer-events-none absolute rounded-full"
        aria-hidden
      />

      <div
        className="memorial-portrait__halo pointer-events-none absolute rounded-full bg-maroon-900/10"
        aria-hidden
      />

      <div className="memorial-portrait__photo absolute left-1/2 top-1/2 overflow-hidden rounded-full border-[3px] border-gold-300 bg-maroon-900 shadow-lg">
        {photoUrl ? (
          // Use plain img for signed S3 URLs — more reliable than next/image sizing.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={name}
            className="block h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-6xl text-gold-200 sm:text-7xl md:text-8xl">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {placed.map(({ entry, x, y, delay, ring }) => {
        const from = entry.name?.trim();
        const action =
          CARE_GESTURE_META[entry.gesture]?.actionLabel ?? entry.gesture;
        const label = from ? `${action} — from ${from}` : action;
        const emoji = CARE_GESTURE_META[entry.gesture]?.emoji ?? "💛";
        const isActive = activeId === entry.careId;
        return (
          <button
            key={entry.careId}
            type="button"
            className={`memorial-gesture memorial-gesture--${entry.gesture}${
              ring > 0 ? ` memorial-gesture--ring-${ring}` : ""
            }${isActive ? " memorial-gesture--active" : ""}`}
            style={{
              left: `calc(50% + ${x}%)`,
              top: `calc(50% + ${y}%)`,
              animationDelay: `${delay}s`,
            }}
            aria-label={label}
            aria-expanded={isActive}
            onMouseEnter={() => setActiveId(entry.careId)}
            onMouseLeave={() =>
              setActiveId((id) => (id === entry.careId ? null : id))
            }
            onFocus={() => setActiveId(entry.careId)}
            onBlur={() =>
              setActiveId((id) => (id === entry.careId ? null : id))
            }
            onClick={() =>
              setActiveId((id) => (id === entry.careId ? null : entry.careId))
            }
          >
            <span className="memorial-gesture__icon" aria-hidden>
              {emoji}
            </span>
          </button>
        );
      })}

      {active && (
        <div
          className="memorial-gesture-tip"
          role="tooltip"
          style={{
            left: `calc(50% + ${active.x}%)`,
            top: `calc(50% + ${active.y}%)`,
          }}
          onMouseEnter={() => setActiveId(active.entry.careId)}
          onMouseLeave={() => setActiveId(null)}
        >
          <p className="memorial-gesture-tip__gesture">
            {CARE_GESTURE_META[active.entry.gesture]?.emoji ?? "💛"}{" "}
            {CARE_GESTURE_META[active.entry.gesture]?.actionLabel ??
              active.entry.gesture}
          </p>
          <p className="memorial-gesture-tip__from">
            {active.entry.name?.trim() || "Anonymous"}
          </p>
          {active.entry.note?.trim() && (
            <p className="memorial-gesture-tip__note">
              {active.entry.note.trim()}
            </p>
          )}
          <p className="memorial-gesture-tip__date">
            {formatDate(active.entry.createdAt)}
          </p>
        </div>
      )}

      {placed.length > 0 && (
        <p className="memorial-portrait__count sr-only">
          {placed.length} care gesture{placed.length === 1 ? "" : "s"} around
          the portrait. Hover or tap each to read who left it.
        </p>
      )}

      {burst && (
        <span
          key={burst.id}
          className={`memorial-gesture-burst memorial-gesture-burst--${burst.gesture}`}
          aria-live="polite"
        >
          {CARE_GESTURE_META[burst.gesture]?.emoji ?? "💛"}
        </span>
      )}
    </div>
  );
}
