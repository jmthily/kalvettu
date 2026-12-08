"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { CareGesture, CareGestureKind } from "@/lib/types";
import { CARE_GESTURE_META } from "@/lib/care-gestures";
import {
  normalizePortraitSize,
  portraitSizeCm,
  type PortraitSize,
} from "@/lib/portrait-size";

type Burst = {
  id: string;
  gesture: CareGestureKind;
};

/**
 * Memorial portrait with outer gesture ring.
 * Size is admin-controlled (sm–xl); xl ≈ half of A3 (21 cm).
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

  const placed = useMemo(() => {
    const approved = care.filter((c) => c.approved !== false);
    const capped = approved.slice(0, 12);
    const n = Math.max(capped.length, 1);
    return capped.map((entry, i) => {
      const angleDeg = -90 + (i * 360) / n;
      const angleRad = (angleDeg * Math.PI) / 180;
      const r = 46;
      return {
        entry,
        x: Math.cos(angleRad) * r,
        y: Math.sin(angleRad) * r,
        delay: (i % 6) * 0.35,
      };
    });
  }, [care]);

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

      {placed.map(({ entry, x, y, delay }) => {
        const from = entry.name?.trim();
        const label = from ? `From ${from}` : "A gesture of care";
        const emoji = CARE_GESTURE_META[entry.gesture]?.emoji ?? "💛";
        return (
          <span
            key={entry.careId}
            className={`memorial-gesture memorial-gesture--${entry.gesture}`}
            style={{
              left: `calc(50% + ${x}%)`,
              top: `calc(50% + ${y}%)`,
              animationDelay: `${delay}s`,
            }}
            title={label}
            aria-label={label}
          >
            <span className="memorial-gesture__icon" aria-hidden>
              {emoji}
            </span>
          </span>
        );
      })}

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
