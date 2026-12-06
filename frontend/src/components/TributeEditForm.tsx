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
  listTributeMedia,
  MAX_TRIBUTE_AV,
  MAX_TRIBUTE_IMAGES,
  removeTributeMediaAt,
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

export function TributeForm({
  memorialId,
  tribute,
  onSaved,
  onCancel,
  focusVoice = false,
  focusMode = "audio",
}: TributeFormProps) {
  const isCreate = !tribute;
  const [name, setName] = useState(tribute?.name ?? "");
  const [relationship, setRelationship] = useState(tribute?.relationship ?? "");
  const [location, setLocation] = useState(tribute?.location ?? "");
  const [message, setMessage] = useState(tribute?.message ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editorApiRef = useRef<RichTextEditorHandle | null>(null);

  const mediaItems = listTributeMedia(message);
  // Always show recorder open when editing an existing tribute, or when create was opened for voice.
  const recorderOpen = focusVoice || !isCreate;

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

  function removeMedia(index: number) {
    const next = removeTributeMediaAt(message, index);
    setMessage(next);
    editorApiRef.current?.setHtml(next);
  }

  const recorder = (
    <div className="space-y-2 rounded-xl border-2 border-maroon-300 bg-maroon-50 p-4">
      <p className="text-sm font-semibold text-maroon-900">
        {isCreate ? "Record voice or video for this tribute" : "Add voice or video to this tribute"}
      </p>
      <p className="text-xs text-stone-600">
        Choose Voice or Video, record, tap Attach, then Save changes below.
      </p>
      <TributeMediaRecorder
        memorialId={memorialId}
        disabled={saving}
        defaultOpen={recorderOpen}
        defaultMode={focusMode}
        openLabel="Open voice / video recorder"
        title="Recorder"
        hint="Voice and video both work here — switch the tab, then Start recording."
        onUploaded={(html) => editorApiRef.current?.appendHtml(html)}
      />
      {mediaItems.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-maroon-200 pt-3">
          <li className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Attached media
          </li>
          {mediaItems.map((item, index) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <span className="text-stone-700">
                {item.kind === "audio"
                  ? "🎙 "
                  : item.kind === "video"
                    ? "🎬 "
                    : "🖼 "}
                {item.label}
              </span>
              <button
                type="button"
                onClick={() => removeMedia(index)}
                className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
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

      {/* Put recorder first when adding voice/video to an existing post */}
      {!isCreate && recorder}

      <RichTextEditor
        key={tribute?.tributeId ?? "new"}
        memorialId={memorialId}
        label="Tribute message"
        initialHtml={tribute?.message}
        onChange={setMessage}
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
