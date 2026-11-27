"use client";

import { sanitizeTributeHtml, isHtmlContent } from "@/lib/tribute-html";

export function TributeContent({ content }: { content: string }) {
  if (isHtmlContent(content)) {
    return (
      <div
        className="tribute-content leading-relaxed text-stone-700"
        dangerouslySetInnerHTML={{ __html: sanitizeTributeHtml(content) }}
      />
    );
  }

  return (
    <p className="whitespace-pre-wrap leading-relaxed text-stone-700">{content}</p>
  );
}
