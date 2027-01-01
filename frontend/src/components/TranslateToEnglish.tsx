"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { needsEnglishTranslation } from "@/lib/text-locale";

export function TranslateToEnglish({
  source,
  cacheScope,
  className,
  label = "Translate to English",
  buttonClassName,
}: {
  source: string;
  /** When set, English is saved in DynamoDB and reused until the source text changes. */
  cacheScope?: string;
  className?: string;
  label?: string;
  buttonClassName?: string;
}) {
  const text = source.replace(/\s+/g, " ").trim();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [translation, setTranslation] = useState("");
  const [saved, setSaved] = useState(false);
  const [manual, setManual] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!text || !cacheScope || !needsEnglishTranslation(text)) {
      setSaved(false);
      return;
    }
    let cancelled = false;
    void api.translate
      .getCached(cacheScope, text)
      .then((res) => {
        if (cancelled || !res.cached || !res.translatedText) return;
        setTranslation(res.translatedText);
        setSaved(true);
        setManual(Boolean(res.manual));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cacheScope, text]);

  if (!text || !needsEnglishTranslation(text)) return null;

  async function translate() {
    if (saved && translation) {
      setOpen(true);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await api.translate.toEnglish(text, cacheScope);
      setTranslation(res.translatedText);
      setSaved(Boolean(cacheScope) && (res.cached || Boolean(res.translatedText)));
      setManual(Boolean(res.manual));
      setOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Translation failed");
    } finally {
      setLoading(false);
    }
  }

  const buttonLabel =
    loading
      ? "Translating…"
      : saved && !open
        ? "Show English"
        : label;

  return (
    <div className={`no-print ${className ?? ""}`}>
      {!open ? (
        <button
          type="button"
          onClick={() => void translate()}
          disabled={loading}
          className={
            buttonClassName ??
            "text-xs font-medium text-gold-800 underline decoration-gold-400/80 underline-offset-2 hover:text-gold-900 disabled:opacity-60"
          }
        >
          {buttonLabel}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-stone-500 underline hover:text-stone-700"
        >
          Hide English translation
        </button>
      )}
      {saved && !open ? (
        <span className="ml-2 text-[11px] text-stone-500">
          {manual ? "Family translation" : "Saved"}
        </span>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
      {open && translation ? (
        <div
          className="mt-2 rounded-lg border border-stone-200 bg-stone-50/90 px-3 py-2 text-sm leading-relaxed text-stone-800"
          lang="en"
        >
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-stone-500">
            English
            {saved ? (manual ? " · family translation" : " · saved") : ""}
          </p>
          <p className="whitespace-pre-wrap">{translation}</p>
        </div>
      ) : null}
    </div>
  );
}