"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { needsEnglishTranslation } from "@/lib/text-locale";

export function TranslateToEnglish({
  source,
  className,
  label = "Translate to English",
  buttonClassName,
}: {
  source: string;
  className?: string;
  label?: string;
  buttonClassName?: string;
}) {
  const text = source.replace(/\s+/g, " ").trim();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [translation, setTranslation] = useState("");
  const [error, setError] = useState("");

  if (!text || !needsEnglishTranslation(text)) return null;

  async function translate() {
    setLoading(true);
    setError("");
    try {
      const res = await api.translate.toEnglish(text);
      setTranslation(res.translatedText);
      setOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Translation failed");
    } finally {
      setLoading(false);
    }
  }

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
          {loading ? "Translating…" : label}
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
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
      {open && translation ? (
        <div
          className="mt-2 rounded-lg border border-stone-200 bg-stone-50/90 px-3 py-2 text-sm leading-relaxed text-stone-800"
          lang="en"
        >
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-stone-500">
            English
          </p>
          <p className="whitespace-pre-wrap">{translation}</p>
        </div>
      ) : null}
    </div>
  );
}