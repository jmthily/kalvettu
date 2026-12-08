"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FocusEvent,
} from "react";
import type { CareGesture, CareGestureKind } from "@/lib/types";
import { CARE_GESTURE_META, CARE_STAT_ORDER } from "@/lib/care-gestures";
import {
  normalizePortraitGarland,
  normalizePortraitGesturePlacement,
  normalizePortraitRichDecor,
  normalizePortraitShape,
  PORTRAIT_GARLAND_SRC,
  PORTRAIT_LAMP_SRC,
  type PortraitGesturePlacement,
  type PortraitShape,
} from "@/lib/portrait-cover";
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

function uniqueKinds(entries: CareGesture[]): CareGestureKind[] {
  const counts = Object.fromEntries(
    CARE_STAT_ORDER.map((k) => [k, 0])
  ) as Record<CareGestureKind, number>;
  for (const entry of entries) {
    if (entry.gesture in counts) counts[entry.gesture] += 1;
  }
  return CARE_STAT_ORDER.filter((k) => counts[k] > 0);
}

function placeUniqueKinds(entries: CareGesture[]): RingIcon[] {
  const kinds = uniqueKinds(entries);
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

function KuthuVilakku({
  side,
  rich,
}: {
  side: "left" | "right";
  rich: boolean;
}) {
  if (rich) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={PORTRAIT_LAMP_SRC}
        alt=""
        className={`memorial-altar__lamp memorial-altar__lamp--${side} memorial-altar__lamp--rich`}
        aria-hidden
        draggable={false}
      />
    );
  }

  return (
    <svg
      className={`memorial-altar__lamp memorial-altar__lamp--${side}`}
      viewBox="0 0 48 220"
      aria-hidden
      focusable="false"
    >
      <ellipse
        className="memorial-altar__flame"
        cx="24"
        cy="18"
        rx="7"
        ry="12"
        fill="#fbbf24"
      />
      <ellipse cx="24" cy="20" rx="3.5" ry="7" fill="#fef3c7" opacity="0.9" />
      <path
        d="M12 32 C12 28 36 28 36 32 L34 40 C34 44 14 44 14 40 Z"
        fill="#b45309"
      />
      <ellipse cx="24" cy="32" rx="12" ry="4" fill="#f59e0b" />
      <rect x="20" y="40" width="8" height="130" rx="2" fill="#d97706" />
      <ellipse cx="24" cy="55" rx="11" ry="3.5" fill="#b45309" />
      <ellipse cx="24" cy="80" rx="10" ry="3" fill="#b45309" />
      <ellipse cx="24" cy="110" rx="11" ry="3.5" fill="#b45309" />
      <ellipse cx="24" cy="140" rx="10" ry="3" fill="#b45309" />
      <path
        d="M8 170 C8 162 40 162 40 170 L38 188 C38 198 10 198 10 188 Z"
        fill="#92400e"
      />
      <ellipse cx="24" cy="170" rx="16" ry="5" fill="#d97706" />
      <ellipse cx="24" cy="188" rx="18" ry="6" fill="#78350f" />
      <ellipse cx="24" cy="192" rx="20" ry="4" fill="#b45309" />
    </svg>
  );
}

function PortraitGarland({ rich }: { rich: boolean }) {
  if (rich) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={PORTRAIT_GARLAND_SRC}
        alt=""
        className="memorial-altar__garland memorial-altar__garland--rich"
        aria-hidden
        draggable={false}
      />
    );
  }

  return (
    <svg
      className="memorial-altar__garland"
      viewBox="0 0 320 360"
      preserveAspectRatio="none"
      aria-hidden
      focusable="false"
    >
      <path
        d="M28 48 C40 20 80 8 160 8 C240 8 280 20 292 48 C300 120 280 220 248 300 C230 340 200 350 160 352 C120 350 90 340 72 300 C40 220 20 120 28 48 Z"
        fill="none"
        stroke="#166534"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M34 52 C48 28 90 16 160 16 C230 16 272 28 286 52 C292 118 274 214 244 288 C228 324 200 336 160 338 C120 336 92 324 76 288 C46 214 28 118 34 52 Z"
        fill="none"
        stroke="#15803d"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.7"
      />
      {[
        [48, 56, "#f43f5e", "#fecdd3"],
        [72, 36, "#fb923c", "#ffedd5"],
        [110, 22, "#fbbf24", "#fef3c7"],
        [160, 16, "#f43f5e", "#fecdd3"],
        [210, 22, "#fb923c", "#ffedd5"],
        [248, 36, "#fbbf24", "#fef3c7"],
        [272, 56, "#f43f5e", "#fecdd3"],
        [286, 100, "#fb923c", "#ffedd5"],
        [278, 160, "#fbbf24", "#fef3c7"],
        [258, 230, "#f43f5e", "#fecdd3"],
        [230, 290, "#fb923c", "#ffedd5"],
        [190, 330, "#fbbf24", "#fef3c7"],
        [160, 340, "#f43f5e", "#fecdd3"],
        [130, 330, "#fb923c", "#ffedd5"],
        [90, 290, "#fbbf24", "#fef3c7"],
        [62, 230, "#f43f5e", "#fecdd3"],
        [42, 160, "#fb923c", "#ffedd5"],
        [34, 100, "#fbbf24", "#fef3c7"],
      ].map(([cx, cy, petal, center], i) => (
        <g key={i} transform={`translate(${cx} ${cy})`}>
          <circle r="9" fill={String(petal)} opacity="0.95" />
          <circle r="3.5" fill={String(center)} />
        </g>
      ))}
      {[
        [90, 48],
        [130, 28],
        [190, 28],
        [230, 48],
        [268, 130],
        [250, 260],
        [160, 318],
        [70, 260],
        [52, 130],
      ].map(([cx, cy], i) => (
        <circle
          key={`w-${i}`}
          cx={cx}
          cy={cy}
          r="4"
          fill="#fff7ed"
          opacity="0.95"
        />
      ))}
    </svg>
  );
}

function TrayDecor() {
  return (
    <div className="memorial-altar__tray-decor" aria-hidden>
      <span className="memorial-altar__bloom memorial-altar__bloom--a">🌸</span>
      <span className="memorial-altar__bloom memorial-altar__bloom--b">🏵️</span>
      <span className="memorial-altar__bloom memorial-altar__bloom--c">🌼</span>
      <span className="memorial-altar__bloom memorial-altar__bloom--d">🌺</span>
      <span className="memorial-altar__mini-lamp memorial-altar__mini-lamp--l">
        🪔
      </span>
      <span className="memorial-altar__mini-lamp memorial-altar__mini-lamp--r">
        🪔
      </span>
      <span className="memorial-altar__bloom memorial-altar__bloom--e">🌿</span>
      <span className="memorial-altar__bloom memorial-altar__bloom--f">🍃</span>
    </div>
  );
}

function GestureTip({
  current,
  rotateIndex,
  total,
  className,
  style,
}: {
  current: CareGesture;
  rotateIndex: number;
  total: number;
  className: string;
  style?: CSSProperties;
}) {
  return (
    <div
      key={current.careId}
      className={className}
      role="status"
      aria-live="polite"
      style={style}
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
      {total > 1 && (
        <p className="memorial-gesture-tip__pager">
          {(rotateIndex % total) + 1} / {total}
        </p>
      )}
    </div>
  );
}

/**
 * Memorial cover portrait with selectable shape, optional garland,
 * and gestures either around the photo or on an offering tray.
 */
export function MemorialPortraitGestures({
  photoUrl,
  name,
  care,
  burstGesture,
  burstNonce = 0,
  size,
  shape,
  garland,
  gesturePlacement,
  richDecor,
}: {
  photoUrl?: string | null;
  name: string;
  care: CareGesture[];
  burstGesture?: CareGestureKind | null;
  burstNonce?: number;
  size?: PortraitSize | string | null;
  shape?: PortraitShape | string | null;
  garland?: boolean | string | null;
  gesturePlacement?: PortraitGesturePlacement | string | null;
  richDecor?: boolean | string | null;
}) {
  const [burst, setBurst] = useState<Burst | null>(null);
  const [hovering, setHovering] = useState(false);
  const [rotateIndex, setRotateIndex] = useState(0);
  const [rotationOrder, setRotationOrder] = useState<CareGesture[]>([]);

  const preset = normalizePortraitSize(size);
  const cm = portraitSizeCm(preset);
  const ratio = cm / 21;
  const coverShape = normalizePortraitShape(shape);
  const showGarland = normalizePortraitGarland(garland);
  const placement = normalizePortraitGesturePlacement(gesturePlacement);
  const useRichDecor = normalizePortraitRichDecor(richDecor);
  const isSquare = coverShape === "square";
  const useTray = placement === "tray";

  const allEntries = useMemo(() => approvedGestures(care), [care]);
  const ringIcons = useMemo(
    () => placeUniqueKinds(allEntries),
    [allEntries]
  );
  const trayKinds = useMemo(() => uniqueKinds(allEntries), [allEntries]);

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
    !useTray && current
      ? ringIcons.find((icon) => icon.kind === current.gesture) ?? null
      : null;

  const photo = photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photoUrl}
      alt={name}
      className="block h-full w-full object-cover"
    />
  ) : (
    <div
      className={`flex h-full w-full items-center justify-center bg-maroon-900 font-serif text-6xl text-gold-200 sm:text-7xl md:text-8xl`}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );

  const hoverHandlers = {
    onMouseEnter: () => setHovering(true),
    onMouseLeave: () => setHovering(false),
    onFocusCapture: () => setHovering(true),
    onBlurCapture: (e: FocusEvent<HTMLDivElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setHovering(false);
      }
    },
  };

  return (
    <div
      id="memorial-portrait"
      className={`memorial-portrait memorial-altar relative mx-auto memorial-portrait--${coverShape} memorial-portrait--gestures-${placement}${
        useRichDecor ? " memorial-portrait--rich-decor" : ""
      }`}
      data-portrait-size={preset}
      data-portrait-shape={coverShape}
      data-portrait-gestures={placement}
      data-portrait-rich={useRichDecor ? "true" : "false"}
      style={
        {
          ["--portrait-size"]: `${cm}cm`,
          ["--portrait-ratio"]: String(ratio),
        } as CSSProperties
      }
      {...(!useTray ? hoverHandlers : {})}
    >
      <div className="memorial-altar__stage">
        {isSquare && <KuthuVilakku side="left" rich={useRichDecor} />}

        <div className="memorial-altar__frame-wrap">
          {isSquare ? (
            <div className="memorial-altar__frame">
              <div className="memorial-altar__photo">{photo}</div>
              {showGarland && <PortraitGarland rich={useRichDecor} />}
            </div>
          ) : (
            <>
              {!useTray && (
                <>
                  <div
                    className="memorial-portrait__ring pointer-events-none absolute rounded-full"
                    aria-hidden
                  />
                  <div
                    className="memorial-portrait__halo pointer-events-none absolute rounded-full bg-maroon-900/10"
                    aria-hidden
                  />
                </>
              )}
              <div className="memorial-portrait__photo-shell absolute left-1/2 top-1/2">
                <div className="memorial-portrait__photo overflow-hidden rounded-full border-[3px] border-gold-300 bg-maroon-900 shadow-lg">
                  {photo}
                </div>
                {showGarland && <PortraitGarland rich={useRichDecor} />}
              </div>
            </>
          )}

          {!useTray &&
            ringIcons.map(({ kind, x, y, delay }) => {
              const emoji = CARE_GESTURE_META[kind]?.emoji ?? "💛";
              const label = CARE_GESTURE_META[kind]?.actionLabel ?? kind;
              const isLit = highlightKind === kind;
              return (
                <span
                  key={kind}
                  className={`memorial-gesture memorial-gesture--ring memorial-gesture--${kind}${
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

          {!useTray && current && tipAnchor && (
            <GestureTip
              current={current}
              rotateIndex={rotateIndex}
              total={rotationOrder.length}
              className="memorial-gesture-tip memorial-gesture-tip--rotate"
              style={{
                left: `calc(50% + ${tipAnchor.x}%)`,
                top: `calc(50% + ${tipAnchor.y}%)`,
              }}
            />
          )}

          {!useTray && allEntries.length > 0 && (
            <>
              <p className="sr-only">
                {allEntries.length} care gesture
                {allEntries.length === 1 ? "" : "s"}. Hover or focus the portrait
                to rotate through each remembrance.
              </p>
              <button
                type="button"
                className="memorial-portrait__hover-hit"
                aria-label={`View ${allEntries.length} care gestures in rotation`}
                onFocus={() => setHovering(true)}
                onBlur={() => setHovering(false)}
              />
            </>
          )}

          {!useTray && burst && (
            <span
              key={burst.id}
              className={`memorial-gesture-burst memorial-gesture-burst--${burst.gesture}`}
              aria-live="polite"
            >
              {CARE_GESTURE_META[burst.gesture]?.emoji ?? "💛"}
            </span>
          )}
        </div>

        {isSquare && <KuthuVilakku side="right" rich={useRichDecor} />}
      </div>

      {useTray && (
        <div className="memorial-altar__tray" {...hoverHandlers}>
          <TrayDecor />
          <div className="memorial-altar__tray-plate">
            {trayKinds.length > 0 ? (
              <div className="memorial-altar__tray-gestures">
                {trayKinds.map((kind, i) => {
                  const emoji = CARE_GESTURE_META[kind]?.emoji ?? "💛";
                  const label = CARE_GESTURE_META[kind]?.actionLabel ?? kind;
                  const isLit = highlightKind === kind;
                  return (
                    <span
                      key={kind}
                      className={`memorial-gesture memorial-gesture--tray memorial-gesture--${kind}${
                        isLit ? " memorial-gesture--active" : ""
                      }`}
                      style={{ animationDelay: `${(i % 6) * 0.35}s` }}
                      title={label}
                      aria-hidden
                    >
                      <span className="memorial-gesture__icon">{emoji}</span>
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="memorial-altar__tray-empty">
                Offerings appear here when visitors leave a gesture
              </p>
            )}
          </div>

          {current && (
            <GestureTip
              current={current}
              rotateIndex={rotateIndex}
              total={rotationOrder.length}
              className="memorial-gesture-tip memorial-gesture-tip--tray"
            />
          )}

          {allEntries.length > 0 && (
            <>
              <p className="sr-only">
                {allEntries.length} care gesture
                {allEntries.length === 1 ? "" : "s"} on the offering tray. Hover
                or focus the tray to rotate through each remembrance.
              </p>
              <button
                type="button"
                className="memorial-altar__tray-hit"
                aria-label={`View ${allEntries.length} care gestures in rotation`}
                onFocus={() => setHovering(true)}
                onBlur={() => setHovering(false)}
              />
            </>
          )}

          {burst && (
            <span
              key={burst.id}
              className={`memorial-gesture-burst memorial-gesture-burst--tray memorial-gesture-burst--${burst.gesture}`}
              aria-live="polite"
            >
              {CARE_GESTURE_META[burst.gesture]?.emoji ?? "💛"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
