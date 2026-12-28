"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { combinedBiographyHtml } from "@/lib/tribute-html";
import type { Memorial } from "@/lib/types";

export function useBiographyEditor(
  memorial: Memorial | null,
  setMemorial: (memorial: Memorial) => void
) {
  const [biographyHtml, setBiographyHtml] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const biography = combinedBiographyHtml(
    memorial?.biography,
    memorial?.lifeHistory
  );
  const hasBiography = Boolean(biography.trim());

  function startEdit() {
    setEditing(true);
    setSaveMessage(null);
    setError(null);
  }

  function cancelEdit() {
    if (!memorial) return;
    setBiographyHtml(
      combinedBiographyHtml(memorial.biography, memorial.lifeHistory)
    );
    setEditing(false);
    setError(null);
  }

  async function handleSave() {
    if (!memorial) return;
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const updated = await api.memorials.update(memorial.memorialId, {
        biography: biographyHtml,
        lifeHistory: "",
      });
      setMemorial(updated);
      setBiographyHtml(
        combinedBiographyHtml(updated.biography, updated.lifeHistory)
      );
      setEditing(false);
      setSaveMessage("Biography saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save biography");
    } finally {
      setSaving(false);
    }
  }

  return {
    biographyHtml,
    setBiographyHtml,
    editing,
    saving,
    error,
    setError,
    saveMessage,
    biography,
    hasBiography,
    startEdit,
    cancelEdit,
    handleSave,
  };
}
