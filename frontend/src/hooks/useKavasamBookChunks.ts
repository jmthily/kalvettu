"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  KAVASAM_DEFAULT_IMAGE_SIZE,
  defaultKavasamFlowStyle,
  kavasamHtmlToText,
  plainTextToKavasamHtml,
  splitKavasamFallback,
  type KavasamFlowStyle,
} from "@/lib/book-kavasam";
import {
  displayedKavasamLeafSize,
  loadKavasamImageSize,
  measureKavasamBookChunks,
} from "@/lib/measure-kavasam-pages";

export function useKavasamBookChunks(
  html: string,
  imageUrl?: string | null,
  style: KavasamFlowStyle = defaultKavasamFlowStyle(html)
): string[] {
  const fallback = useMemo(
    () =>
      splitKavasamFallback(kavasamHtmlToText(html)).map((chunk) =>
        plainTextToKavasamHtml(chunk)
      ),
    [html]
  );
  const [measured, setMeasured] = useState<string[] | null>(null);
  const styleRef = useRef(style);
  styleRef.current = style;
  const styleKey = `${style.fontSize}|${style.bold}|${style.italic}|${style.align}|${style.color}|${style.xPct}|${style.yPct}|${style.widthPct}|${style.heightPct}`;

  useEffect(() => {
    let cancelled = false;
    let lastSize = "";
    let imageSize: { width: number; height: number } = {
      ...KAVASAM_DEFAULT_IMAGE_SIZE,
    };
    const sizeKey = () => {
      const size = displayedKavasamLeafSize();
      return `${Math.round(size.width)}x${Math.round(size.height)}:${imageSize.width}x${imageSize.height}:${styleKey}`;
    };
    const run = () => {
      try {
        lastSize = sizeKey();
        const next = measureKavasamBookChunks(html, imageSize, styleRef.current);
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
  }, [html, imageUrl, styleKey]);

  return measured ?? fallback;
}
