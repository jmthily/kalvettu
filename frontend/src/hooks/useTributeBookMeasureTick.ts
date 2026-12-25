"use client";

import { useEffect, useState } from "react";

/** Recompute tribute A5 pagination after fonts load or the window size changes. */
export function useTributeBookMeasureTick(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    void document.fonts?.ready.then(bump);
    window.addEventListener("resize", bump);
    return () => window.removeEventListener("resize", bump);
  }, []);

  return tick;
}
