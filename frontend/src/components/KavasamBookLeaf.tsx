"use client";

import { useEffect, useRef, useState } from "react";
import {
  KAVASAM_CONTACT_EMAIL,
  KAVASAM_DEFAULT_IMAGE_SIZE,
  KAVASAM_LEAF_LAYOUT,
  kavasamEmailBox,
  kavasamPaintedRect,
  kavasamTextBox,
} from "@/lib/book-kavasam";

export function KavasamBookLeaf({
  text,
  imageUrl,
}: {
  text: string;
  imageUrl?: string | null;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [leaf, setLeaf] = useState({ width: 0, height: 0 });
  const [imageSize, setImageSize] = useState<{
    width: number;
    height: number;
  }>(KAVASAM_DEFAULT_IMAGE_SIZE);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setLeaf({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const painted = kavasamPaintedRect(
    leaf.width || 360,
    leaf.height || 510,
    imageSize.width,
    imageSize.height
  );
  const textBox = kavasamTextBox(painted);
  const scale = Math.max(leaf.width, 1) / 360;
  const fontSize = Math.max(8, KAVASAM_LEAF_LAYOUT.fontSize * scale);
  const emailSize = Math.max(8, 9 * scale);
  const emailBox = kavasamEmailBox(leaf.height || 510, painted, emailSize);

  return (
    <div
      ref={stageRef}
      className="kalvettu-kavasam-leaf relative h-full w-full overflow-hidden bg-[#f6e8cc]"
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          onLoad={(event) => {
            const img = event.currentTarget;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              setImageSize({
                width: img.naturalWidth,
                height: img.naturalHeight,
              });
            }
          }}
        />
      ) : null}
      <div
        className="absolute overflow-hidden whitespace-pre-wrap break-words"
        style={{
          top: `${textBox.top}px`,
          left: `${textBox.left}px`,
          width: `${textBox.width}px`,
          height: `${textBox.height}px`,
          fontFamily: "serif",
          fontSize: `${fontSize}px`,
          lineHeight: 1.35,
          color: KAVASAM_LEAF_LAYOUT.color,
          textAlign: "left",
        }}
        lang="ta"
      >
        {text}
      </div>
      <p
        className="absolute left-0 right-0 text-center"
        style={{
          top: `${emailBox.top}px`,
          fontSize: `${emailSize}px`,
          lineHeight: 1.2,
          color: "#6b1d2f",
          letterSpacing: "0.01em",
        }}
      >
        {KAVASAM_CONTACT_EMAIL}
      </p>
    </div>
  );
}
