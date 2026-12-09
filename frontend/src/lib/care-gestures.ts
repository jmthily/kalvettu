import type { CareGesture, CareGestureKind } from "@/lib/types";

/** Display order for “Remembered with love” stats. */
export const CARE_STAT_ORDER: CareGestureKind[] = [
  "flowers",
  "garland",
  "lamp",
  "candle",
  "prayer",
  "incense",
  "leaves",
];

/**
 * Tray offering order: flowers/leaves at the sides, candle + lamp in the
 * middle so the candle is not covered by large flower icons.
 */
export const TRAY_GESTURE_ORDER: CareGestureKind[] = [
  "leaves",
  "flowers",
  "garland",
  "candle",
  "lamp",
  "incense",
  "prayer",
];

export const CARE_GESTURE_META: Record<
  CareGestureKind,
  { actionLabel: string; statLabel: string; emoji: string }
> = {
  flowers: { actionLabel: "Leave flowers", statLabel: "Flowers", emoji: "🌸" },
  garland: { actionLabel: "Offer a garland", statLabel: "Garlands", emoji: "🏵️" },
  lamp: { actionLabel: "Light a lamp", statLabel: "Lamps", emoji: "🪔" },
  candle: { actionLabel: "Light a candle", statLabel: "Candles", emoji: "🕯️" },
  prayer: { actionLabel: "Offer a prayer", statLabel: "Prayers", emoji: "🙏" },
  incense: { actionLabel: "Leave incense", statLabel: "Incense", emoji: "🌿" },
  leaves: { actionLabel: "Leave leaves", statLabel: "Leaves", emoji: "🍃" },
};

export function countCareGestures(care: CareGesture[]): Record<CareGestureKind, number> {
  const counts = Object.fromEntries(
    CARE_STAT_ORDER.map((k) => [k, 0])
  ) as Record<CareGestureKind, number>;

  for (const entry of care) {
    if (entry.approved === false) continue;
    if (entry.gesture in counts) {
      counts[entry.gesture] += 1;
    }
  }
  return counts;
}

export function totalCareGestures(care: CareGesture[]): number {
  return care.filter((c) => c.approved !== false).length;
}
