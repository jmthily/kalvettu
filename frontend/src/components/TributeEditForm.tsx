"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { LocationInput } from "@/components/LocationInput";
import { RichTextEditor, type RichTextEditorHandle } from "@/components/RichTextEditor";
import { TributeMediaRecorder } from "@/components/TributeMediaRecorder";
import { TributeContent } from "@/components/TributeContent";
import {
  countTributeAv,
  countTributeImages,
  MAX_TRIBUTE_AV,
  MAX_TRIBUTE_IMAGES,
  mergeTributeHtml,
  splitTributeAv,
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
  /** Which recorder tab to open when focusVoice is set. */
  focusMode?: "audio" | "video";
};

function splitInitial(message?: string) {
  return splitTributeAv(message ?? "");
}

export function TributeForm({
  memorialId,
  tribute,
  onSaved,
  onCancel,
  focusVoice = false,
  focusMode = "audio",
}: TributeFormProps) {
  const isCreate = !tribute;
  const initial = splitInitial(tribute?.message);
  const [name, setName] = useState(tribute?.name ?? "");
  const [relationship, setRelationship] = useState(tribute?.relationship ?? "");
  const [location, setLocation] = useState(tribute?.location ?? "");
  const [textHtml, setTextHtml] = useState(initial.textHtml);
  const [avHtml, setAvHtml] = useState<string[]>(initial.avHtml);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editorApiRef = useRef<RichTextEditorHandle | null>(null);

  const message = mergeTributeHtml(textHtml, avHtml);
  const recorderOpen = focusVoice || !isCreate;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const hasText = stripHtml(textHtml).length > 0;
    const hasAv = avHtml.length > 0;
    const hasImages = countTributeImages(textHtml) > 0;
    if (!hasText && !hasAv && !hasImages) {
      setError("Add a written message or attach a voice/video recording.");
      return;
    }
    if (countTributeImages(textHtml) > MAX_TRIBUTE_IMAGES) {
      setError(`Please use at most ${MAX_TRIBUTE_IMAGES} images.`);
      return;
    }
    if (countTributeAv(message) > MAX_TRIBUTE_AV || avHtml.length > MAX_TRIBUTE_AV) {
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

  function attachRecording(html: string) {
    if (avHtml.length >= MAX_TRIBUTE_AV) {
      setError(`You can add up to ${MAX_TRIBUTE_AV} voice or video recordings per memory.`);
      return;
    }
    setError(null);
    setAvHtml((prev) => [...prev, html]);
  }

  function removeAttachment(index: number) {
    setAvHtml((prev) => prev.filter((_, i) => i !== index));
  }

  const recorder = (
    <div className="space-y-3 rounded-xl border-2 border-maroon-300 bg-maroon-50 p-4">
      <p className="text-sm font-semibold text-maroon-900">
        {isCreate ? "Record voice or video for this tribute" : "Add voice or video to this tribute"}
      </p>
      <p className="text-xs text-stone-600">
        Recordings are kept separately from the written text (browsers remove them from the text
        box). After Attach, click Save changes.
      </p>
      <TributeMediaRecorder
        memorialId={memorialId}
        disabled={saving}
        defaultOpen={recorderOpen}
        defaultMode={focusMode}
        openLabel="Open voice / video recorder"
        title="Recorder"
        hint="Switch Voice or Video, record, then Attach."
        onUploaded={attachRecording}
      />
      {avHtml.length > 0 && (
        <div className="space-y-3 border-t border-maroon-200 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Attached voice / video ({avHtml.length})
          </p>
          {avHtml.map((html, index) => (
            <div
              key={`av-${index}`}
              className="rounded-lg border border-stone-200 bg-white p-3"
            >
              <TributeContent content={html} />
              <button
                type="button"
                onClick={() => removeAttachment(index)}
                className="mt-2 rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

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

      {!isCreate && recorder}

      <RichTextEditor
        key={tribute?.tributeId ?? "new"}
        memorialId={memorialId}
        label="Tribute message"
        initialHtml={initial.textHtml}
        onChange={setTextHtml}
        editorApiRef={editorApiRef}
        required
      />

      {isCreate && recorder}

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
