"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FocusEvent,
} from "react";
import type { CareGesture, CareGestureKind } from "@/lib/types";
import {
  CARE_GESTURE_META,
  CARE_STAT_ORDER,
  TRAY_GESTURE_ORDER,
} from "@/lib/care-gestures";
import {
  normalizePortraitFrameStyle,
  normalizePortraitGarlandStyle,
  normalizePortraitGesturePlacement,
  normalizePortraitRichDecor,
  normalizePortraitShape,
  portraitGarlandSrc,
  PORTRAIT_GESTURE_ICON_SRC,
  PORTRAIT_INCENSE_HOLDER_SRC,
  PORTRAIT_LAMP_SRC,
  PORTRAIT_PANNEER_SEMBU_SRC,
  type PortraitFrameStyle,
  type PortraitGarlandStyle,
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

function uniqueKinds(
  entries: CareGesture[],
  order: CareGestureKind[] = CARE_STAT_ORDER
): CareGestureKind[] {
  const counts = Object.fromEntries(
    CARE_STAT_ORDER.map((k) => [k, 0])
  ) as Record<CareGestureKind, number>;
  for (const entry of entries) {
    if (entry.gesture in counts) counts[entry.gesture] += 1;
  }
  return order.filter((k) => counts[k] > 0);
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

function GestureVisual({ kind }: { kind: CareGestureKind }) {
  const src = PORTRAIT_GESTURE_ICON_SRC[kind];
  const emoji = CARE_GESTURE_META[kind]?.emoji ?? "💛";
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className="memorial-gesture__photo"
        draggable={false}
        aria-hidden
      />
    );
  }
  return <span className="memorial-gesture__icon">{emoji}</span>;
}

function LampFlame() {
  return (
    <span className="memorial-altar__fire" aria-hidden>
      <span className="memorial-altar__fire-outer" />
      <span className="memorial-altar__fire-mid" />
      <span className="memorial-altar__fire-core" />
    </span>
  );
}

function KuthuVilakku({
  side,
  rich,
}: {
  side: "left" | "right";
  rich: boolean;
}) {
  return (
    <div
      className={`memorial-altar__lamp-wrap memorial-altar__lamp-wrap--${side}${
        rich ? " memorial-altar__lamp-wrap--rich" : ""
      }`}
    >
      <div className="memorial-altar__lamp-body">
        {rich ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={PORTRAIT_LAMP_SRC}
            alt=""
            className={`memorial-altar__lamp memorial-altar__lamp--${side} memorial-altar__lamp--rich`}
            aria-hidden
            draggable={false}
          />
        ) : (
          <svg
            className={`memorial-altar__lamp memorial-altar__lamp--${side}`}
            viewBox="0 0 48 220"
            aria-hidden
            focusable="false"
          >
            {/* Flame is the CSS overlay on the lamp body */}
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
        )}
        <LampFlame />
      </div>
    </div>
  );
}

function PortraitGarland({
  style,
}: {
  style: Exclude<PortraitGarlandStyle, "none">;
}) {
  const src = portraitGarlandSrc(style);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={`memorial-altar__garland memorial-altar__garland--rich memorial-altar__garland--${style}`}
      aria-hidden
      draggable={false}
    />
  );
}

function TrayDecor() {
  return (
    <div className="memorial-altar__tray-decor" aria-hidden>
      {/* Panneer sembu — outside tray, left, same floor level */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={PORTRAIT_PANNEER_SEMBU_SRC}
        alt=""
        className="memorial-altar__tray-vessel memorial-altar__tray-vessel--panneer"
        draggable={false}
      />
      {/* Incense holder — outside tray, right, with rising smoke */}
      <div className="memorial-altar__tray-vessel memorial-altar__tray-vessel--incense">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={PORTRAIT_INCENSE_HOLDER_SRC}
          alt=""
          className="memorial-altar__tray-vessel-img"
          draggable={false}
        />
        <span className="memorial-altar__incense-smoke" aria-hidden>
          <span className="memorial-altar__smoke-wisp memorial-altar__smoke-wisp--a" />
          <span className="memorial-altar__smoke-wisp memorial-altar__smoke-wisp--b" />
          <span className="memorial-altar__smoke-wisp memorial-altar__smoke-wisp--c" />
        </span>
      </div>
      {/* Edge-only décor — keep the plate centre clear for real offerings */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={PORTRAIT_GESTURE_ICON_SRC.flowers}
        alt=""
        className="memorial-altar__bloom-img memorial-altar__bloom-img--a"
        draggable={false}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={PORTRAIT_GESTURE_ICON_SRC.leaves}
        alt=""
        className="memorial-altar__bloom-img memorial-altar__bloom-img--c"
        draggable={false}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={PORTRAIT_GESTURE_ICON_SRC.garland}
        alt=""
        className="memorial-altar__bloom-img memorial-altar__bloom-img--d"
        draggable={false}
      />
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

function BottomFrameFlowers() {
  return (
    <span className="pointer-events-none absolute -bottom-3 left-1/2 z-10 -translate-x-1/2 select-none drop-shadow-md" aria-hidden>
      <svg width="136" height="44" viewBox="0 0 136 44" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 30C34 22 50 18 68 18C86 18 102 22 118 30" stroke="#2f6f3e" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="26" cy="28" rx="9" ry="4" transform="rotate(-18 26 28)" fill="#3a864b" />
        <ellipse cx="110" cy="28" rx="9" ry="4" transform="rotate(18 110 28)" fill="#3a864b" />
        <ellipse cx="46" cy="25" rx="8" ry="4" transform="rotate(-10 46 25)" fill="#2f6f3e" />
        <ellipse cx="90" cy="25" rx="8" ry="4" transform="rotate(10 90 25)" fill="#2f6f3e" />
        <circle cx="34" cy="24" r="7" fill="#f59e0b" />
        <circle cx="34" cy="24" r="3" fill="#fef08a" />
        <circle cx="102" cy="24" r="7" fill="#f59e0b" />
        <circle cx="102" cy="24" r="3" fill="#fef08a" />
        <circle cx="52" cy="20" r="8" fill="#e11d48" />
        <circle cx="52" cy="20" r="3.2" fill="#fecdd3" />
        <circle cx="84" cy="20" r="8" fill="#e11d48" />
        <circle cx="84" cy="20" r="3.2" fill="#fecdd3" />
        <circle cx="68" cy="18" r="9.5" fill="#fbbf24" />
        <circle cx="68" cy="18" r="4" fill="#fffbeb" />
        <circle cx="68" cy="30" r="6" fill="#be123c" />
        <circle cx="68" cy="30" r="2.2" fill="#fda4af" />
      </svg>
    </span>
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
  scalePct,
  shape,
  frameStyle,
  garland,
  garlandStyle,
  bottomFlowers,
  gesturePlacement,
  richDecor,
}: {
  photoUrl?: string | null;
  name: string;
  care: CareGesture[];
  burstGesture?: CareGestureKind | null;
  burstNonce?: number;
  size?: PortraitSize | string | null;
  scalePct?: number;
  shape?: PortraitShape | string | null;
  frameStyle?: PortraitFrameStyle | string | null;
  garland?: boolean | string | null;
  garlandStyle?: PortraitGarlandStyle | string | null;
  bottomFlowers?: boolean;
  gesturePlacement?: PortraitGesturePlacement | string | null;
  richDecor?: boolean | string | null;
}) {
  const [burst, setBurst] = useState<Burst | null>(null);
  const [hovering, setHovering] = useState(false);
  const [rotateIndex, setRotateIndex] = useState(0);
  const [rotationOrder, setRotationOrder] = useState<CareGesture[]>([]);

  const preset = normalizePortraitSize(size);
  const clampedScale =
    typeof scalePct === "number" && Number.isFinite(scalePct)
      ? Math.max(50, Math.min(130, scalePct)) / 100
      : 1;
  const cm = Number((portraitSizeCm(preset) * clampedScale).toFixed(2));
  const ratio = cm / 21;
  const coverShape = normalizePortraitShape(shape);
  const frame = normalizePortraitFrameStyle(frameStyle);
  const style = normalizePortraitGarlandStyle(garlandStyle, garland);
  const showGarland = style !== "none";
  const placement = normalizePortraitGesturePlacement(gesturePlacement);
  const useRichDecor = normalizePortraitRichDecor(richDecor);
  const isSquare = coverShape === "square" || coverShape === "rectangle";
  const useTray = placement === "tray";
  const showOrnateChrome = frame === "ornate";

  const allEntries = useMemo(() => approvedGestures(care), [care]);
  const ringIcons = useMemo(
    () => placeUniqueKinds(allEntries),
    [allEntries]
  );
  const trayKinds = useMemo(
    () => uniqueKinds(allEntries, TRAY_GESTURE_ORDER),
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
      className={`memorial-portrait memorial-altar relative mx-auto memorial-portrait--${coverShape} memorial-portrait--frame-${frame} memorial-portrait--gestures-${placement} memorial-portrait--garland-${style}${
        useRichDecor ? " memorial-portrait--rich-decor" : ""
      }`}
      data-portrait-size={preset}
      data-portrait-shape={coverShape}
      data-portrait-frame={frame}
      data-portrait-gestures={placement}
      data-portrait-garland={style}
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
            <>
              <div className={`memorial-altar__frame memorial-altar__frame--${frame}`}>
                {showOrnateChrome && (
                  <>
                    <span className="memorial-altar__frame-rail" aria-hidden />
                    <span className="memorial-altar__frame-mat" aria-hidden />
                  </>
                )}
                <div className="memorial-altar__photo">{photo}</div>
              </div>
              {/* Garland sits outside the gold frame (sibling), draped on the rim */}
              {showGarland && <PortraitGarland style={style} />}
              {bottomFlowers && <BottomFrameFlowers />}
            </>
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
                <div className="memorial-portrait__photo memorial-portrait__photo--circle overflow-hidden rounded-full bg-maroon-900">
                  {photo}
                </div>
                {showGarland && <PortraitGarland style={style} />}
                {bottomFlowers && <BottomFrameFlowers />}
              </div>
            </>
          )}

          {!useTray &&
            ringIcons.map(({ kind, x, y, delay }) => {
              const label = CARE_GESTURE_META[kind]?.actionLabel ?? kind;
              const isLit = highlightKind === kind;
              return (
                <span
                  key={kind}
                  className={`memorial-gesture memorial-gesture--ring memorial-gesture--photo memorial-gesture--${kind}${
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
                  <GestureVisual kind={kind} />
                </span>
              );
            })}

          {!useTray && allEntries.length > 0 && (
            <p className="sr-only">
              {allEntries.length} care gesture
              {allEntries.length === 1 ? "" : "s"}. Hover or focus near the
              portrait to rotate through each remembrance.
            </p>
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

      {/* Tip below the photo — never overlaid on the face */}
      {!useTray && current && (
        <GestureTip
          current={current}
          rotateIndex={rotateIndex}
          total={rotationOrder.length}
          className="memorial-gesture-tip memorial-gesture-tip--below"
        />
      )}

      {useTray && (
        <div className="memorial-altar__tray" {...hoverHandlers}>
          <div className="memorial-altar__tray-shell">
            <div className="memorial-altar__tray-plate" aria-hidden>
              <span className="memorial-altar__tray-handle memorial-altar__tray-handle--left" />
              <span className="memorial-altar__tray-handle memorial-altar__tray-handle--right" />
              <span className="memorial-altar__tray-shine" />
              <span className="memorial-altar__tray-inner" />
            </div>
            {/* Décor + offerings share one floor so feet sit on the plate */}
            <div className="memorial-altar__tray-floor">
              <TrayDecor />
              {trayKinds.length > 0 ? (
                <div className="memorial-altar__tray-gestures">
                  {trayKinds.map((kind, i) => {
                    const label =
                      CARE_GESTURE_META[kind]?.actionLabel ?? kind;
                    const isLit = highlightKind === kind;
                    return (
                      <span
                        key={kind}
                        className={`memorial-gesture memorial-gesture--tray memorial-gesture--photo memorial-gesture--${kind}${
                          isLit ? " memorial-gesture--active" : ""
                        }`}
                        style={{ animationDelay: `${(i % 6) * 0.35}s` }}
                        title={label}
                        aria-hidden
                      >
                        <GestureVisual kind={kind} />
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
            <span className="memorial-altar__tray-front-lip" aria-hidden />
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
