"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function AutoFitBookText({
  text,
  lang,
}: {
  text: string;
  lang?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [fontSize, setFontSize] = useState(14);
  const [lineHeight, setLineHeight] = useState(1.5);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const p = textRef.current;
    if (!box || !p) return;

    const fit = () => {
      const availH = box.clientHeight;
      if (availH <= 0) return;

      // Start at comfortable size and step down until everything fits with no scroll.
      let size = 14.5;
      let lh = 1.5;
      p.style.fontSize = `${size}px`;
      p.style.lineHeight = String(lh);

      while (p.scrollHeight > availH && size > 8) {
        size = Math.round((size - 0.5) * 10) / 10;
        lh = size <= 11 ? 1.32 : size <= 12.5 ? 1.4 : 1.48;
        p.style.fontSize = `${size}px`;
        p.style.lineHeight = String(lh);
      }

      setFontSize(size);
      setLineHeight(lh);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text]);

  return (
    <div
      ref={boxRef}
      className="flex h-full w-full items-center justify-center overflow-hidden px-1"
    >
      <p
        ref={textRef}
        lang={lang}
        style={{ fontSize: `${fontSize}px`, lineHeight }}
        className="w-full max-w-md whitespace-pre-wrap text-left text-stone-700"
      >
        {text}
      </p>
    </div>
  );
}

export function AutoFitScaleBox({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;

    const fit = () => {
      const availW = box.clientWidth;
      const availH = box.clientHeight;
      const natW = inner.scrollWidth || inner.offsetWidth;
      const natH = inner.scrollHeight || inner.offsetHeight;
      if (!availW || !availH || !natW || !natH) return;
      // Leave a small 4% safety margin so ornate frame / garland edges never clip.
      const next = Math.min((availW * 0.96) / natW, (availH * 0.96) / natH, 1.35);
      setScale(Math.max(0.35, Math.round(next * 1000) / 1000));
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <div
        ref={innerRef}
        style={{ transform: `scale(${scale})` }}
        className="origin-center shrink-0 p-5"
      >
        {children}
      </div>
    </div>
  );
}
