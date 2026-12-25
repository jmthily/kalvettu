"use client";

import { useEffect, useState } from "react";

export function usePersistedScale(
  storageKey: string,
  initial = 1
): [number, (next: number) => void] {
  const [scale, setScale] = useState(initial);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? Number(raw) : NaN;
      if (Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 2) {
        setScale(parsed);
      } else {
        setScale(initial);
      }
    } catch {
      /* ignore storage errors */
    }
  }, [storageKey, initial]);

  function update(next: number) {
    setScale(next);
    try {
      localStorage.setItem(storageKey, String(next));
    } catch {
      /* ignore storage errors */
    }
  }

  return [scale, update];
}

export const TRIBUTE_FONT_SCALE_KEY = "kalvettu:tribute-font-scale";

export const BOOK_VIEW_SCALE_KEY = "kalvettu:book-view-scale-v2";
/** Online book 100% matches the previous 150% reading size. */
export const BOOK_VIEW_BASE_SCALE = 1.5;

export function tributeItemScaleKey(tributeId: string): string {
  return `${TRIBUTE_FONT_SCALE_KEY}:${tributeId}`;
}
