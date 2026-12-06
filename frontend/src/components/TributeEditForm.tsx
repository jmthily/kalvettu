"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { LocationInput } from "@/components/LocationInput";
import { RichTextEditor, type RichTextEditorHandle } from "@/components/RichTextEditor";
import { TributeMediaRecorder } from "@/components/TributeMediaRecorder";
import {
  countTributeAv,
  countTributeImages,
  MAX_TRIBUTE_AV,
  MAX_TRIBUTE_IMAGES,
  stripHtml,
} from "@/lib/tribute-html";
import type { Tribute } from "@/lib/types";

type TributeFormProps = {
  memorialId: string;
  /** Omit for admin create; provide for edit */
  tribute?: Tribute;
  onSaved: () => void;
  onCancel: () => void;
  /** Open the voice/video recorder immediately (e.g. Add voice). */
  focusVoice?: boolean;
};

export function TributeForm({
  memorialId,
  tribute,
  onSaved,
  onCancel,
  focusVoice = false,
}: TributeFormProps) {
  const isCreate = !tribute;
  const [name, setName] = useState(tribute?.name ?? "");
  const [relationship, setRelationship] = useState(tribute?.relationship ?? "");
  const [location, setLocation] = useState(tribute?.location ?? "");
  const [message, setMessage] = useState(tribute?.message ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editorApiRef = useRef<RichTextEditorHandle | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const hasText = stripHtml(message).length > 0;
    const hasAv = countTributeAv(message) > 0;
    const hasImages = countTributeImages(message) > 0;
    if (!hasText && !hasAv && !hasImages) {
      setError("Add a written message or attach a voice/video recording.");
      return;
    }
    if (countTributeImages(message) > MAX_TRIBUTE_IMAGES) {
      setError(`Please use at most ${MAX_TRIBUTE_IMAGES} images.`);
      return;
    }
    if (countTributeAv(message) > MAX_TRIBUTE_AV) {
      setError(`Please use at most ${MAX_TRIBUTE_AV} voice or video recordings.`);
      return;
    }
    if (!name.trim()) {
      setError("Please enter who this tribute is from.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body = {
        name: name.trim(),
        relationship: relationship.trim() || undefined,
        location: location.trim() || undefined,
        message,
      };
      if (isCreate) {
        await api.tributes.createAdmin(memorialId, body);
      } else {
        await api.tributes.update(memorialId, tribute.tributeId, body);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save tribute");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4 border-t border-stone-200 pt-4">
      <FormInput
        label="Tribute from"
        name="tribute_from"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name of the person this memory is from"
        required
      />
      <FormInput
        label="Their relationship to the memorial person"
        name="edit_relationship"
        value={relationship}
        onChange={(e) => setRelationship(e.target.value)}
        placeholder="e.g. niece, childhood friend, colleague"
      />
      <LocationInput value={location} onChange={setLocation} />
      <RichTextEditor
        key={tribute?.tributeId ?? "new"}
        memorialId={memorialId}
        label="Tribute message"
        initialHtml={tribute?.message}
        onChange={setMessage}
        editorApiRef={editorApiRef}
        required
      />
      <TributeMediaRecorder
        memorialId={memorialId}
        disabled={saving}
        defaultOpen={focusVoice}
        defaultMode="audio"
        openLabel={isCreate ? "Voice a new tribute" : "Add voice to this tribute"}
        title={isCreate ? "Voice a new tribute" : "Add voice to this tribute"}
        hint={
          isCreate
            ? "Record a spoken memory, then save. Admin tributes publish immediately."
            : "Record and attach a voice note (or video) to this existing tribute, then save."
        }
        onUploaded={(html) => editorApiRef.current?.appendHtml(html)}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {saving
            ? "Saving…"
            : isCreate
              ? "Add tribute"
              : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-white disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

/** @deprecated Use TributeForm */
export const TributeEditForm = TributeForm;
