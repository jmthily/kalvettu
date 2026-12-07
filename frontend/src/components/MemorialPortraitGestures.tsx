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

type Burst = {
  id: string;
  gesture: CareGestureKind;
};

/** ~5cm portrait with an outer ring that holds care gestures. */
export function MemorialPortraitGestures({
  photoUrl,
  name,
  care,
  burstGesture,
  burstNonce = 0,
  /** Portrait diameter in CSS (default 5cm ≈ physical photo size). */
  photoSize = "5cm",
}: {
  photoUrl?: string | null;
  name: string;
  care: CareGesture[];
  /** Fires a one-shot fly-in when a visitor just sent this gesture. */
  burstGesture?: CareGestureKind | null;
  /** Bump to replay burst for the same gesture kind. */
  burstNonce?: number;
  photoSize?: string;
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
    const capped = approved.slice(0, 12);
    const n = Math.max(capped.length, 1);
    return capped.map((entry, i) => {
      // Evenly around the outer ring, starting at top.
      const angleDeg = -90 + (i * 360) / n;
      const angleRad = (angleDeg * Math.PI) / 180;
      // Radius as % of outer box — sits on the decorative ring.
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
      style={{
        // Outer box: photo + ring margin for gestures
        width: `calc(${photoSize} + 3.25cm)`,
        height: `calc(${photoSize} + 3.25cm)`,
      }}
    >
      {/* Outer gesture ring */}
      <div
        className="memorial-portrait__ring pointer-events-none absolute inset-[0.55cm] rounded-full"
        aria-hidden
      />

      {/* Soft halo between ring and photo */}
      <div
        className="pointer-events-none absolute inset-[1.1cm] rounded-full bg-maroon-900/10"
        aria-hidden
      />

      {/* Portrait */}
      <div
        className="absolute left-1/2 top-1/2 overflow-hidden rounded-full border-[3px] border-gold-300 bg-maroon-900 shadow-lg"
        style={{
          width: photoSize,
          height: photoSize,
          transform: "translate(-50%, -50%)",
        }}
      >
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={name}
            width={220}
            height={220}
            className="h-full w-full object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-5xl text-gold-200">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Persistent approved gestures on the outer ring */}
      {placed.map(({ entry, x, y, delay }) => {
        const from = entry.name?.trim();
        const label = from ? `From ${from}` : "A gesture of care";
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
