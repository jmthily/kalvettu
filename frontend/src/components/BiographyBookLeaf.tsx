"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BiographyBody } from "@/components/BiographyBody";
import {
  biographyLeafLayout,
  type BiographyTextBox,
} from "@/lib/book-biography";
import type { SectionPageStyle } from "@/lib/kalvettu-book-config";

function boxStyle(
  box: BiographyTextBox,
  scale: number,
  extra?: { bottom?: string }
): CSSProperties {
  return {
    position: "absolute",
    left: `${box.x}%`,
    top: `${box.y}%`,
    width: `${box.w}%`,
    margin: 0,
    fontFamily: box.fontFamily,
    fontSize: `${Math.max(4, box.fontSize * scale)}px`,
    lineHeight: 1.35,
    color: box.color,
    fontWeight: box.bold ? 700 : 400,
    fontStyle: box.italic ? "italic" : "normal",
    textAlign: box.align,
    ...extra,
  };
}

export function BiographyBookLeaf({
  heading,
  content,
  style,
  showHeading = true,
}: {
  heading?: string;
  content?: string | null;
  style?: SectionPageStyle | null;
  showHeading?: boolean;
}) {
  const layout = biographyLeafLayout(style);
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setScale(el.clientWidth / 360);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout.fromCanvas]);

  if (!layout.fromCanvas) {
    return (
      <div className="kalvettu-biography-leaf min-h-0 overflow-hidden">
        <BiographyBody content={content} emptyLabel="" />
      </div>
    );
  }

  const headingText = heading?.trim() ?? "";
  return (
    <div
      ref={stageRef}
      className="kalvettu-biography-leaf kalvettu-biography-leaf--canvas relative h-full w-full overflow-hidden"
    >
      {showHeading && layout.heading && headingText ? (
        <h2 style={boxStyle(layout.heading, scale)}>{headingText}</h2>
      ) : null}
      <div
        className="kalvettu-biography-leaf__body overflow-hidden"
        style={boxStyle(layout.body, scale, { bottom: "7%" })}
      >
        <BiographyBody
          content={content}
          emptyLabel=""
          className="leading-[inherit] text-inherit"
        />
      </div>
    </div>
  );
}
