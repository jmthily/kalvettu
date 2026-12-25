"use client";

import { useEffect, useMemo, useState } from "react";
import { splitBiographyForBook } from "@/lib/book-biography";
import {
  displayedBiographyLeafSize,
  measureBiographyBookChunks,
  type BiographyMeasureOptions,
} from "@/lib/measure-biography-pages";

export function useBiographyBookChunks(
  opts: BiographyMeasureOptions
): string[] {
  const fallback = useMemo(
    () => splitBiographyForBook(opts.content, opts.style),
    [opts.content, opts.style]
  );
  const measureKey = useMemo(
    () =>
      JSON.stringify({
        content: opts.content,
        style: opts.style ?? null,
        heading: opts.heading,
        showHeading: opts.showHeading !== false,
        pageFrame: opts.pageFrame ?? opts.style?.pageFrame ?? "classic",
      }),
    [
      opts.content,
      opts.style,
      opts.heading,
      opts.showHeading,
      opts.pageFrame,
    ]
  );
  const [measured, setMeasured] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    let lastSize = "";
    const sizeKey = () => {
      const size = displayedBiographyLeafSize();
      return `${Math.round(size.width)}x${Math.round(size.height)}`;
    };
    const run = () => {
      try {
        lastSize = sizeKey();
        const next = measureBiographyBookChunks(opts);
        if (!cancelled && next) setMeasured(next);
      } catch {
        if (!cancelled) setMeasured(null);
      }
    };
    run();
    void document.fonts?.ready.then(() => {
      if (!cancelled) run();
    });
    const remasureIfSizeChanged = () => {
      if (cancelled) return;
      if (sizeKey() !== lastSize) run();
    };
    window.addEventListener("resize", remasureIfSizeChanged);
    const observer = new MutationObserver(remasureIfSizeChanged);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelled = true;
      window.removeEventListener("resize", remasureIfSizeChanged);
      observer.disconnect();
    };
    // measureKey captures the biography content and layout that change pagination.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureKey]);

  return measured ?? fallback;
}
