"use client";

import { TributeContent } from "@/components/TributeContent";
import { TranslateToEnglish } from "@/components/TranslateToEnglish";
import { biographyPlainText, isHtmlContent } from "@/lib/tribute-html";

export function BiographyBody({
  content,
  emptyLabel = "Biography will appear here when the family adds it.",
  className,
  showTranslate = true,
  translateCacheScope,
}: {
  content?: string | null;
  emptyLabel?: string;
  className?: string;
  showTranslate?: boolean;
  translateCacheScope?: string;
}) {
  const value = content?.trim() ?? "";
  const textClass =
    className ??
    "text-sm leading-relaxed text-stone-800 sm:text-base";
  if (!value) {
    return <p className="text-center text-sm text-stone-500">{emptyLabel}</p>;
  }
  const plain = biographyPlainText(value);
  const translateBlock =
    showTranslate && plain ? (
      <TranslateToEnglish
        source={plain}
        cacheScope={translateCacheScope}
        className="mt-3"
      />
    ) : null;

  if (!isHtmlContent(value)) {
    return (
      <>
        <p className={`whitespace-pre-wrap break-words ${textClass}`}>
          {value}
        </p>
        {translateBlock}
      </>
    );
  }
  return (
    <div className={textClass}>
      <TributeContent
        content={value}
        showTranslate={showTranslate}
        translateCacheScope={translateCacheScope}
      />
    </div>
  );
}
