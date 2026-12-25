"use client";

import { useEffect, useMemo, useState } from "react";
import {
  KAVASAM_DEFAULT_IMAGE_SIZE,
  splitKavasamFallback,
} from "@/lib/book-kavasam";
import { displayedBiographyLeafSize } from "@/lib/measure-biography-pages";
import {
  loadKavasamImageSize,
  measureKavasamBookChunks,
} from "@/lib/measure-kavasam-pages";

export function useKavasamBookChunks(
  text: string,
  imageUrl?: string | null
): string[] {
  const fallback = useMemo(() => splitKavasamFallback(text), [text]);
  const [measured, setMeasured] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    let lastSize = "";
    let imageSize: { width: number; height: number } = {
      ...KAVASAM_DEFAULT_IMAGE_SIZE,
    };
    const sizeKey = () => {
      const size = displayedBiographyLeafSize();
      return `${Math.round(size.width)}x${Math.round(size.height)}:${imageSize.width}x${imageSize.height}`;
    };
    const run = () => {
      try {
        lastSize = sizeKey();
        const next = measureKavasamBookChunks(text, imageSize);
        if (!cancelled && next) setMeasured(next);
      } catch {
        if (!cancelled) setMeasured(null);
      }
    };
    run();
    void loadKavasamImageSize(imageUrl).then((size) => {
      if (cancelled) return;
      imageSize = size;
      run();
    });
    void document.fonts?.ready.then(() => {
      if (!cancelled) run();
    });
    const remeasureIfSizeChanged = () => {
      if (cancelled) return;
      if (sizeKey() !== lastSize) run();
    };
    window.addEventListener("resize", remeasureIfSizeChanged);
    const observer = new MutationObserver(remeasureIfSizeChanged);
    observer.observe(document.body, { childList: true, subtree: true });
    const retry = window.setTimeout(run, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(retry);
      window.removeEventListener("resize", remeasureIfSizeChanged);
      observer.disconnect();
    };
  }, [text, imageUrl]);

  return measured ?? fallback;
}
