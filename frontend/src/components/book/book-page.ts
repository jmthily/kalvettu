import type { ReactNode } from "react";
import type { KalvettuPageFrameId } from "@/lib/kalvettu-book-config";

export type BookPage = {
  id: string;
  title: string;
  hideHeader?: boolean;
  /** Ornamental A5 frame for this leaf (defaults to book-wide). */
  pageFrame?: KalvettuPageFrameId;
  /** Factory so screen + print each get their own element tree. */
  render: () => ReactNode;
};
