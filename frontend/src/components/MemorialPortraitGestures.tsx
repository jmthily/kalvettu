"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import type { CareGesture, CareGestureKind } from "@/lib/types";

const GESTURE_EMOJI: Record<CareGestureKind, string> = {
  candle: "🕯️",
  flowers: "🌸",
  prayer: "🙏",
  incense: "🌿",
};

/** Stable-ish orbit slots around the portrait (percent from center). */
const ORBIT = [
  { x: -42, y: -8 },
  { x: 42, y: -6 },
  { x: -38, y: 28 },
  { x: 40, y: 30 },
  { x: 0, y: -48 },
  { x: -28, y: -36 },
  { x: 30, y: -38 },
  { x: -20, y: 44 },
  { x: 22, y: 46 },
  { x: 0, y: 50 },
  { x: -48, y: 12 },
  { x: 48, y: 14 },
];

type Burst = {
  id: string;
  gesture: CareGestureKind;
};

export function MemorialPortraitGestures({
  photoUrl,
  name,
  care,
  burstGesture,
  burstNonce = 0,
  size = 128,
}: {
  photoUrl?: string | null;
  name: string;
  care: CareGesture[];
  /** Fires a one-shot fly-in when a visitor just sent this gesture. */
  burstGesture?: CareGestureKind | null;
  /** Bump to replay burst for the same gesture kind. */
  burstNonce?: number;
  size?: number;
}) {
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => {
    if (!burstGesture || !burstNonce) return;
    const id = `burst-${burstNonce}`;
    setBurst({ id, gesture: burstGesture });
    const t = window.setTimeout(() => setBurst(null), 2800);
    return () => window.clearTimeout(t);
  }, [burstGesture, burstNonce]);

  const placed = useMemo(() => {
    const approved = care.filter((c) => c.approved !== false);
    // Newest first, cap so the portrait stays readable.
    return approved.slice(0, ORBIT.length).map((entry, i) => ({
      entry,
      slot: ORBIT[i % ORBIT.length],
      delay: (i % 6) * 0.35,
    }));
  }, [care]);

  return (
    <div
      id="memorial-portrait"
      className="memorial-portrait relative mx-auto"
      style={{ width: size, height: size }}
    >
      <div
        className="relative overflow-hidden rounded-full border-4 border-gold-300 bg-maroon-900 shadow-lg"
        style={{ width: size, height: size }}
      >
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={name}
            width={size}
            height={size}
            className="h-full w-full object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-4xl text-gold-200">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Persistent approved gestures orbiting the portrait */}
      {placed.map(({ entry, slot, delay }) => {
        const from = entry.name?.trim();
        const label = from ? `From ${from}` : "A gesture of care";
        return (
          <span
            key={entry.careId}
            className={`memorial-gesture memorial-gesture--${entry.gesture}`}
            style={{
              left: `calc(50% + ${slot.x}%)`,
              top: `calc(50% + ${slot.y}%)`,
              animationDelay: `${delay}s`,
            }}
            title={label}
            aria-label={label}
          >
            <span className="memorial-gesture__icon" aria-hidden>
              {GESTURE_EMOJI[entry.gesture]}
            </span>
          </span>
        );
      })}

      {/* One-shot burst when a new gesture is sent */}
      {burst && (
        <span
          key={burst.id}
          className={`memorial-gesture-burst memorial-gesture-burst--${burst.gesture}`}
          aria-live="polite"
        >
          {GESTURE_EMOJI[burst.gesture]}
        </span>
      )}
    </div>
  );
}
