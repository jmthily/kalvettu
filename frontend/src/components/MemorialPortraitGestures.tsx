"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import type { CareGesture, CareGestureKind } from "@/lib/types";
import { CARE_GESTURE_META, CARE_STAT_ORDER } from "@/lib/care-gestures";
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

type RingIcon = {
  kind: CareGestureKind;
  x: number;
  y: number;
  delay: number;
};

const RING_RADIUS = 46;
const ROTATE_MS = 2800;

function approvedGestures(care: CareGesture[]): CareGesture[] {
  return care.filter((c) => c.approved !== false);
}

/** Fisher–Yates shuffle (new array). */
function shuffleGestures(entries: CareGesture[]): CareGesture[] {
  const out = [...entries];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** One icon per gesture kind on a single circle (no duplicate icons). */
function placeUniqueKinds(entries: CareGesture[]): RingIcon[] {
  const counts = Object.fromEntries(
    CARE_STAT_ORDER.map((k) => [k, 0])
  ) as Record<CareGestureKind, number>;
  for (const entry of entries) {
    if (entry.gesture in counts) counts[entry.gesture] += 1;
  }
  const kinds = CARE_STAT_ORDER.filter((k) => counts[k] > 0);
  const n = Math.max(kinds.length, 1);
  return kinds.map((kind, i) => {
    const angleDeg = -90 + (i * 360) / n;
    const angleRad = (angleDeg * Math.PI) / 180;
    return {
      kind,
      x: Math.cos(angleRad) * RING_RADIUS,
      y: Math.sin(angleRad) * RING_RADIUS,
      delay: (i % 6) * 0.35,
    };
  });
}

/**
 * Memorial portrait with a single outer gesture ring.
 * Ring shows each gesture kind once; hover rotates through every individual
 * remembrance (who / note / date).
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
  const [hovering, setHovering] = useState(false);
  const [rotateIndex, setRotateIndex] = useState(0);
  /** Fresh random order each time the portrait is hovered. */
  const [rotationOrder, setRotationOrder] = useState<CareGesture[]>([]);
  const preset = normalizePortraitSize(size);
  const cm = portraitSizeCm(preset);
  const ratio = cm / 21;

  const allEntries = useMemo(() => approvedGestures(care), [care]);
  const ringIcons = useMemo(
    () => placeUniqueKinds(allEntries),
    [allEntries]
  );

  useEffect(() => {
    if (!burstGesture || !burstNonce) return;
    const id = `burst-${burstNonce}`;
    setBurst({ id, gesture: burstGesture });
    const t = window.setTimeout(() => setBurst(null), 2800);
    return () => window.clearTimeout(t);
  }, [burstGesture, burstNonce]);

  useEffect(() => {
    if (!hovering || allEntries.length === 0) {
      setRotateIndex(0);
      setRotationOrder([]);
      return;
    }
    setRotationOrder(shuffleGestures(allEntries));
    setRotateIndex(0);
  }, [hovering, allEntries]);

  useEffect(() => {
    if (!hovering || rotationOrder.length <= 1) return;
    const t = window.setInterval(() => {
      setRotateIndex((i) => (i + 1) % rotationOrder.length);
    }, ROTATE_MS);
    return () => window.clearInterval(t);
  }, [hovering, rotationOrder]);

  const current =
    hovering && rotationOrder.length > 0
      ? rotationOrder[rotateIndex % rotationOrder.length]
      : null;
  const highlightKind = current?.gesture ?? null;
  const tipAnchor =
    ringIcons.find((icon) => icon.kind === highlightKind) ?? null;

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
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHovering(false);
        }
      }}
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

      {ringIcons.map(({ kind, x, y, delay }) => {
        const emoji = CARE_GESTURE_META[kind]?.emoji ?? "💛";
        const label = CARE_GESTURE_META[kind]?.actionLabel ?? kind;
        const isLit = highlightKind === kind;
        return (
          <span
            key={kind}
            className={`memorial-gesture memorial-gesture--${kind}${
              isLit ? " memorial-gesture--active" : ""
            }`}
            style={{
              left: `calc(50% + ${x}%)`,
              top: `calc(50% + ${y}%)`,
              animationDelay: `${delay}s`,
            }}
            title={label}
            aria-hidden
          >
            <span className="memorial-gesture__icon">{emoji}</span>
          </span>
        );
      })}

      {current && tipAnchor && (
        <div
          key={current.careId}
          className="memorial-gesture-tip memorial-gesture-tip--rotate"
          role="status"
          aria-live="polite"
          style={{
            left: `calc(50% + ${tipAnchor.x}%)`,
            top: `calc(50% + ${tipAnchor.y}%)`,
          }}
        >
          <p className="memorial-gesture-tip__gesture">
            {CARE_GESTURE_META[current.gesture]?.emoji ?? "💛"}{" "}
            {CARE_GESTURE_META[current.gesture]?.actionLabel ?? current.gesture}
          </p>
          <p className="memorial-gesture-tip__from">
            {current.name?.trim() || "Anonymous"}
          </p>
          {current.note?.trim() && (
            <p className="memorial-gesture-tip__note">{current.note.trim()}</p>
          )}
          <p className="memorial-gesture-tip__date">
            {formatDate(current.createdAt)}
          </p>
          {rotationOrder.length > 1 && (
            <p className="memorial-gesture-tip__pager">
              {(rotateIndex % rotationOrder.length) + 1} /{" "}
              {rotationOrder.length}
            </p>
          )}
        </div>
      )}

      {allEntries.length > 0 && (
        <p className="sr-only">
          {allEntries.length} care gesture
          {allEntries.length === 1 ? "" : "s"}. Hover or focus the portrait to
          rotate through each remembrance.
        </p>
      )}

      {/* Invisible focus target so keyboard users can start the rotation */}
      {allEntries.length > 0 && (
        <button
          type="button"
          className="memorial-portrait__hover-hit"
          aria-label={`View ${allEntries.length} care gestures in rotation`}
          onFocus={() => setHovering(true)}
          onBlur={() => setHovering(false)}
        />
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
