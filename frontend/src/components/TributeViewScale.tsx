"use client";

import type { ReactNode } from "react";
import { ViewSizeControls } from "@/components/ViewSizeControls";
import {
  tributeItemScaleKey,
  usePersistedScale,
} from "@/lib/view-size";

/** Independent − / % / + size controls for one tribute. */
export function TributeViewScale({
  tributeId,
  children,
  className = "",
  contentClassName = "",
}: {
  tributeId: string;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  const [scale, setScale] = usePersistedScale(tributeItemScaleKey(tributeId));

  return (
    <div className={className}>
      <div className="no-print mb-2 flex justify-end">
        <ViewSizeControls
          label="Text"
          scale={scale}
          onChange={setScale}
        />
      </div>
      <div
        className={`tribute-view-scale ${contentClassName}`.trim()}
        style={{ zoom: scale }}
      >
        {children}
      </div>
    </div>
  );
}
