"use client";

import { useLayoutEffect, useState, type RefObject } from "react";
import { BOOK_VIEW_BASE_SCALE } from "@/lib/view-size";

const A5_RATIO = 148 / 210;
const DESIGN_STAGE_PAD = 36;

export type BookLeafFit = {
  sheetWidth: number;
  sheetHeight: number;
  stageHeight: number;
  scroll: boolean;
};

const EMPTY_FIT: BookLeafFit = {
  sheetWidth: 0,
  sheetHeight: 0,
  stageHeight: 0,
  scroll: false,
};

/** Keep the online A5 leaf fully inside the current screen at 100%. */
export function useBookLeafFit(
  stageRef: RefObject<HTMLDivElement | null>,
  viewScale: number,
  enabled = true
): BookLeafFit {
  const [fit, setFit] = useState<BookLeafFit>(EMPTY_FIT);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!enabled || !stage) return;

    const update = () => {
      const page = stage.querySelector<HTMLElement>(".book-scroll__page");
      const pageStyle = page ? getComputedStyle(page) : null;
      const padX = pageStyle
        ? parseFloat(pageStyle.paddingLeft) + parseFloat(pageStyle.paddingRight)
        : 24;
      const padY = pageStyle
        ? parseFloat(pageStyle.paddingTop) + parseFloat(pageStyle.paddingBottom)
        : 24;
      const availW = Math.max(160, stage.clientWidth - padX);
      const designH =
        (Math.min(window.innerHeight * 0.82, 46 * 16) - DESIGN_STAGE_PAD) *
        BOOK_VIEW_BASE_SCALE;
      const designW = designH * A5_RATIO;
      const capH = Math.max(240, window.innerHeight - 156);
      const fit100 = Math.min(1, availW / designW, capH / designH);
      const sheetWidth = Math.round(designW * fit100 * viewScale);
      const sheetHeight = Math.round(designH * fit100 * viewScale);
      const stageHeight = sheetHeight + padY;
      setFit({
        sheetWidth,
        sheetHeight,
        stageHeight,
        scroll:
          sheetWidth > availW + 1 || stageHeight > window.innerHeight - 16,
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [stageRef, viewScale, enabled]);

  return fit;
}
