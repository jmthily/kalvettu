"use client";

import { TributeContent } from "@/components/TributeContent";
import { isHtmlContent } from "@/lib/tribute-html";

export function BiographyBody({
  content,
  emptyLabel = "Biography will appear here when the family adds it.",
}: {
  content?: string | null;
  emptyLabel?: string;
}) {
  const value = content?.trim() ?? "";
  if (!value) {
    return <p className="text-center text-sm text-stone-500">{emptyLabel}</p>;
  }
  if (!isHtmlContent(value)) {
    return (
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800 sm:text-base">
        {value}
      </p>
    );
  }
  return (
    <div className="text-sm leading-relaxed text-stone-800 sm:text-base">
      <TributeContent content={value} />
    </div>
  );
}
