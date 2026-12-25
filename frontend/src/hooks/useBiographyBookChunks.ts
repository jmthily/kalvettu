"use client";

import { useEffect, useMemo, useState } from "react";
import { splitBiographyForBook } from "@/lib/book-biography";
import {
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
    const run = () => {
      try {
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
    return () => {
      cancelled = true;
    };
    // measureKey captures the biography content and layout that change pagination.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureKey]);

  return measured ?? fallback;
}
