"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export const TributeViewScaleContext = createContext(1);

/** A5 probe width used when tributes are packed onto print leaves. */
const TRIBUTE_A5_PROBE_WIDTH = Math.round((148 / 25.4) * 96);

function applyFitScale(inner: HTMLElement, scale: number) {
  inner.style.zoom = "";
  inner.style.transformOrigin = "top left";
  if (Math.abs(scale - 1) < 0.001) {
    inner.style.transform = "";
    inner.style.width = "100%";
    return;
  }
  // transform:scale() shrinks paint; widen first so the scaled leaf still fills.
  inner.style.width = `${100 / scale}%`;
  inner.style.transform = `scale(${scale})`;
}

export function AutoFitTributeLeaf({
  children,
  preferredFontSize,
  imageOnly = false,
  fitMedia = false,
}: {
  children: ReactNode;
  /**
   * Base body size from admin layout. Content is then scaled to fill the
   * A5 leaf (grow when short, shrink when long) so book view matches the
   * “fills the preview” look instead of looking tiny on a large page.
   */
  preferredFontSize?: number;
  /** Photo-only tribute: stretch the image to the leaf. */
  imageOnly?: boolean;
  /** Photo and recording share the leaf. */
  fitMedia?: boolean;
}) {
  const userScale = useContext(TributeViewScaleContext);
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastScaleRef = useRef(1);
  const baseFont = Math.max(4, preferredFontSize ?? 14);
  const [scale, setScale] = useState(1);
  const [displayFont, setDisplayFont] = useState(baseFont);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = contentRef.current;
    if (!box || !inner) return;

    let raf = 0;
    const fit = () => {
      const availW = box.clientWidth;
      const availH = box.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      // Online leaves are larger than A5. Scale type with the sheet so the
      // print layout stays readable and BOOK zoom grows the words too.
      const sheet =
        box.closest<HTMLElement>(
          ".book-scroll__sheet, .book-print-page__sheet, .kalvettu-sheet"
        ) ?? box;
      const leafScale = Math.max(sheet.clientWidth, 1) / TRIBUTE_A5_PROBE_WIDTH;
      const scaledFont = Math.max(4, baseFont * leafScale);

      // Measure at scale 1 so ratios stay stable across ResizeObserver passes.
      inner.style.transform = "none";
      inner.style.width = "100%";
      inner.style.zoom = "";
      inner.style.fontSize = `${scaledFont}px`;
      inner.style.lineHeight = scaledFont <= 11 ? "1.35" : "1.45";
      setDisplayFont((current) =>
        Math.abs(current - scaledFont) < 0.05 ? current : scaledFont
      );

      const natW = Math.max(inner.offsetWidth, 1);
      const natH = Math.max(inner.scrollHeight, inner.offsetHeight, 1);

      // Keep wrapping at the leaf size. Overflow should already have moved
      // onto the next tribute page; shrink only if a slice still does not fit.
      const fits = natW <= availW + 2 && natH <= availH + 2;
      let next = fits ? 1 : Math.min(availW / natW, availH / natH);
      next = Math.min(2.05, Math.max(0.42, next));
      next = Math.round(next * userScale * 1000) / 1000;

      if (Math.abs(next - lastScaleRef.current) < 0.01) {
        applyFitScale(inner, lastScaleRef.current);
        return;
      }
      lastScaleRef.current = next;
      applyFitScale(inner, next);
      setScale(next);
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };

    fit();
    const ro = new ResizeObserver(schedule);
    ro.observe(box);
    ro.observe(inner);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [baseFont, userScale]);

  const fitted = Math.abs(scale - 1) >= 0.001;

  return (
    <div
      ref={boxRef}
      className={`kalvettu-tribute-leaf flex h-full w-full flex-col justify-start ${
        imageOnly ? "kalvettu-tribute-leaf--photos" : ""
      } ${userScale > 1 ? "overflow-auto" : "overflow-hidden"}`}
    >
      <div
        ref={contentRef}
        style={{
          fontSize: `${displayFont}px`,
          lineHeight: displayFont <= 11 ? 1.35 : 1.45,
          transform: fitted ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
          width: fitted ? `${100 / scale}%` : "100%",
        }}
        className={`w-full ${
          imageOnly || fitMedia ? "flex h-full min-h-0 flex-col" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}
