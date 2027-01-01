"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { needsEnglishTranslation } from "@/lib/text-locale";

export function AdminEnglishTranslationField({
  memorialId,
  scope,
  sourceText,
  label = "English translation (optional)",
  helpText = "Saved English is shown to visitors instead of auto-translation. Update this when the source text above changes.",
  rows = 4,
}: {
  memorialId: string;
  scope: string;
  sourceText: string;
  label?: string;
  helpText?: string;
  rows?: number;
}) {
  const text = sourceText.replace(/\s+/g, " ").trim().slice(0, 4500);
  const [english, setEnglish] = useState("");
  const [manual, setManual] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!text || !scope || !needsEnglishTranslation(text)) {
      setEnglish("");
      setManual(false);
      return;
    }
    let cancelled = false;
    void api.translate
      .getCached(scope, text)
      .then((res) => {
        if (cancelled) return;
        if (res.cached && res.translatedText) {
          setEnglish(res.translatedText);
          setManual(Boolean(res.manual));
        } else {
          setEnglish("");
          setManual(false);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [scope, text]);

  if (!text || !needsEnglishTranslation(text)) return null;

  async function fillFromAuto() {
    setAutoLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await api.translate.toEnglish(text, scope);
      setEnglish(res.translatedText);
      setManual(Boolean(res.manual));
      setMessage(
        res.manual
          ? "Loaded saved family translation."
          : "Auto-translate draft — click Save English to keep it for visitors."
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auto-translate failed");
    } finally {
      setAutoLoading(false);
    }
  }

  async function save() {
    const trimmed = english.replace(/\s+/g, " ").trim();
    if (!trimmed) {
      setError("Enter English text or use Clear saved English.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.translate.saveManual({
        memorialId,
        scope,
        text,
        translatedText: trimmed,
      });
      setManual(true);
      setMessage("English saved for visitors.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function clearSaved() {
    if (
      !window.confirm(
        "Remove saved English? Visitors will use auto-translate again."
      )
    ) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.translate.clearManual({ memorialId, scope });
      setEnglish("");
      setManual(false);
      setMessage("Saved English removed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not clear");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-gold-200/80 bg-gold-50/40 p-4">
      <p className="text-sm font-medium text-maroon-900">{label}</p>
      <p className="mt-1 text-xs text-stone-600">{helpText}</p>
      <textarea
        rows={rows}
        className="mt-3 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
        value={english}
        onChange={(e) => setEnglish(e.target.value)}
        placeholder="Write or paste the English visitors should see…"
        lang="en"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save English"}
        </button>
        <button
          type="button"
          disabled={autoLoading || saving}
          onClick={() => void fillFromAuto()}
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-50"
        >
          {autoLoading ? "Translating…" : "Fill from auto-translate"}
        </button>
        {(manual || english) && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void clearSaved()}
            className="text-sm text-stone-500 underline hover:text-stone-700 disabled:opacity-50"
          >
            Clear saved English
          </button>
        )}
      </div>
      {manual ? (
        <p className="mt-2 text-xs text-gold-800">Visitors see this family translation.</p>
      ) : english ? (
        <p className="mt-2 text-xs text-stone-500">
          Not saved yet — click Save English when ready.
        </p>
      ) : null}
      {message ? (
        <p className="mt-2 text-xs text-green-800" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mt-2 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}