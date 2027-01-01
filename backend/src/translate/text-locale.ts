const LETTER_RE =
  /[\u0B80-\u0BFF\u0D80-\u0DFF\u0900-\u097F\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0600-\u06FF]/u;

export function letterScriptCounts(text: string): {
  tamil: number;
  latin: number;
  total: number;
} {
  let tamil = 0;
  let latin = 0;
  for (const char of text) {
    if (/[\u0B80-\u0BFF]/.test(char)) tamil += 1;
    else if (/[A-Za-z]/.test(char)) latin += 1;
  }
  return { tamil, latin, total: tamil + latin };
}

/** Skip translation when the text is already mainly English/Latin. */
export function isMostlyEnglish(text: string): boolean {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (trimmed.length < 2) return true;
  const { tamil, latin, total } = letterScriptCounts(trimmed);
  if (total === 0) return true;
  if (tamil > 0 && tamil / total >= 0.12) return false;
  const nonLatinScripts = (trimmed.match(LETTER_RE) ?? []).length;
  if (nonLatinScripts / Math.max(trimmed.length, 1) > 0.08) return false;
  return latin / total >= 0.5 || tamil === 0;
}

export function needsEnglishTranslation(text: string): boolean {
  return !isMostlyEnglish(text);
}