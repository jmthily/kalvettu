"use client";

import { TributeContent } from "@/components/TributeContent";
import { isHtmlContent } from "@/lib/tribute-html";

export function BiographyBody({
  content,
  emptyLabel = "Biography will appear here when the family adds it.",
  className,
}: {
  content?: string | null;
  emptyLabel?: string;
  className?: string;
}) {
  const value = content?.trim() ?? "";
  const textClass =
    className ??
    "text-sm leading-relaxed text-stone-800 sm:text-base";
  if (!value) {
    return <p className="text-center text-sm text-stone-500">{emptyLabel}</p>;
  }
  if (!isHtmlContent(value)) {
    return (
      <p className={`whitespace-pre-wrap break-words ${textClass}`}>
        {value}
      </p>
    );
  }
  return (
    <div className={textClass}>
      <TributeContent content={value} />
    </div>
  );
}
