"use client";

import { useRef, useState } from "react";
import { AdminEnglishTranslationField } from "@/components/AdminEnglishTranslationField";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { tributeBodyScope } from "@/lib/translation-scope";
import { LocationInput } from "@/components/LocationInput";
import { RichTextEditor, type RichTextEditorHandle } from "@/components/RichTextEditor";
import { TributeMediaRecorder } from "@/components/TributeMediaRecorder";
import {
  biographyPlainText,
  countTributeImages,
  MAX_TRIBUTE_AV,
  MAX_TRIBUTE_IMAGES,
  mergeTributeHtml,
  splitTributeAv,
  stripHtml,
} from "@/lib/tribute-html";
import { transcriptToHtml } from "@/lib/speech-transcript";
import type { Tribute } from "@/lib/types";

type TributeFormProps = {
  memorialId: string;
  tribute?: Tribute;
  onSaved: () => void;
  onCancel: () => void;
  focusVoice?: boolean;
  focusMode?: "audio" | "video";
  allowImages?: boolean;
  allowAv?: boolean;
};

type AvAttachment = {
  storageHtml: string;
  previewUrl: string;
  kind: "audio" | "video";
};

function splitInitial(message?: string): {
  textHtml: string;
  attachments: AvAttachment[];
} {
  const { textHtml, avHtml } = splitTributeAv(message ?? "");
  const attachments: AvAttachment[] = avHtml.map((html) => {
    const kind: "audio" | "video" = /<video\b/i.test(html) ? "video" : "audio";
    const srcMatch = /\bsrc\s*=\s*"([^"]+)"/i.exec(html);
    const previewUrl = (srcMatch?.[1] ?? "").replace(/&amp;/gi, "&");
    return { storageHtml: html, previewUrl, kind };
  });
  return { textHtml, attachments };
}

export function TributeForm({
  memorialId,
  tribute,
  onSaved,
  onCancel,
  focusVoice = false,
  focusMode = "audio",
  allowImages = true,
  allowAv = true,
}: TributeFormProps) {
  const isCreate = !tribute;
  const initial = splitInitial(tribute?.message);
  const [name, setName] = useState(tribute?.name ?? "");
  const [relationship, setRelationship] = useState(tribute?.relationship ?? "");
  const [location, setLocation] = useState(tribute?.location ?? "");
  const [textHtml, setTextHtml] = useState(initial.textHtml);
  const [attachments, setAttachments] = useState<AvAttachment[]>(initial.attachments);
  const [error, setError] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editorApiRef = useRef<RichTextEditorHandle | null>(null);

  const message = mergeTributeHtml(
    textHtml,
    attachments.map((a) => a.storageHtml)
  );
  const recorderOpen = focusVoice || !isCreate;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const hasText = stripHtml(textHtml).length > 0;
    const hasAv = attachments.length > 0;
    const hasImages = countTributeImages(textHtml) > 0;
    if (!allowAv && hasAv) {
      setError("Voice and video tributes need a higher plan.");
      return;
    }
    if (!allowImages && hasImages) {
      setError("Tribute images need a higher plan.");
      return;
    }
    if (!hasText && !hasAv && !hasImages) {
      setError(
        allowAv
          ? "Add a written message or attach a voice/video recording."
          : "Add a written message."
      );
      return;
    }
    if (countTributeImages(textHtml) > MAX_TRIBUTE_IMAGES) {
      setError(`Please use at most ${MAX_TRIBUTE_IMAGES} images.`);
      return;
    }
    if (attachments.length > MAX_TRIBUTE_AV) {
      setError(`Please use at most ${MAX_TRIBUTE_AV} voice or video recordings.`);
      return;
    }
    if (!name.trim()) {
      setError("Please enter who this tribute is from.");
      return;
    }
    setSaving(true);
    setError(null);
    setSaveNote(null);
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

  function attachRecording(payload: {
    storageHtml: string;
    previewUrl: string;
    kind: "audio" | "video";
    fileKey: string;
    transcript?: string;
  }) {
    if (attachments.length >= MAX_TRIBUTE_AV) {
      setError(`You can add up to ${MAX_TRIBUTE_AV} voice or video recordings per memory.`);
      return;
    }
    setError(null);
    setAttachments((prev) => [
      ...prev,
      {
        storageHtml: payload.storageHtml,
        previewUrl: payload.previewUrl,
        kind: payload.kind,
      },
    ]);
    // New tributes: fill empty message from speech. Existing: keep written text as-is.
    const transcriptHtml = payload.transcript
      ? transcriptToHtml(payload.transcript)
      : "";
    if (transcriptHtml && isCreate && !stripHtml(textHtml)) {
      editorApiRef.current?.setHtml(transcriptHtml);
      setTextHtml(transcriptHtml);
    }
    setSaveNote(
      payload.kind === "audio"
        ? "Voice attached — click Save changes to keep it on this tribute."
        : "Video attached — click Save changes to keep it on this tribute."
    );
  }

  const recorder = (
    <div className="space-y-3 rounded-xl border-2 border-maroon-300 bg-maroon-50 p-4">
      <p className="text-sm font-semibold text-maroon-900">
        {isCreate
          ? "Record voice or video for this tribute"
          : "Add voice or video to this tribute"}
      </p>
      <p className="text-xs text-stone-600">
        {isCreate
          ? "Choose spoken language, record, Attach, then Save. Typing is optional when you record."
          : "You can attach voice or video no matter what is already written. Record → Attach → Save."}
      </p>
      <TributeMediaRecorder
        memorialId={memorialId}
        disabled={saving}
        defaultOpen={recorderOpen}
        defaultMode={focusMode}
        openLabel="Open voice / video recorder"
        title="Recorder"
        hint="Switch Voice or Video, pick language, record, then Attach."
        onUploaded={attachRecording}
      />
      {attachments.length > 0 && (
        <div className="space-y-3 border-t border-maroon-200 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Attached voice / video ({attachments.length}) — will be saved with this tribute
          </p>
          {attachments.map((item, index) => (
            <div
              key={`${item.kind}-${index}-${item.previewUrl.slice(-20)}`}
              className="rounded-lg border border-stone-200 bg-white p-3"
            >
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
                {item.kind === "audio" ? "Voice message" : "Video message"}
              </p>
              {item.kind === "audio" ? (
                <audio controls src={item.previewUrl} className="w-full" preload="metadata" />
              ) : (
                <video
                  controls
                  playsInline
                  src={item.previewUrl}
                  className="max-h-48 w-full rounded-lg bg-black"
                  preload="metadata"
                />
              )}
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => prev.filter((_, i) => i !== index))
                }
                className="mt-2 rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
              >
                Delete recording
              </button>
            </div>
          ))}
        </div>
      )}
      {saveNote && <p className="text-sm font-medium text-green-800">{saveNote}</p>}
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

      {allowAv ? recorder : null}

      <RichTextEditor
        key={tribute?.tributeId ?? "new"}
        memorialId={memorialId}
        label={
          isCreate
            ? "Tribute message (optional if you attach voice/video)"
            : "Tribute message"
        }
        initialHtml={initial.textHtml}
        onChange={setTextHtml}
        editorApiRef={editorApiRef}
        allowImages={allowImages}
        required={false}
        placeholder={
          isCreate
            ? "Optional when recording — filled from speech when available…"
            : "Edit the written message (voice/video attach separately above)…"
        }
      />

      {tribute?.tributeId && biographyPlainText(message) ? (
        <AdminEnglishTranslationField
          memorialId={memorialId}
          scope={tributeBodyScope(memorialId, tribute.tributeId)}
          sourceText={biographyPlainText(message)}
          rows={5}
        />
      ) : null}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {saving
            ? "Saving…"
            : isCreate
              ? "Add tribute"
              : attachments.length > 0
                ? "Save with voice/video"
                : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="w-full rounded-lg border border-stone-300 px-4 py-2.5 text-sm text-stone-600 hover:bg-white disabled:opacity-50 sm:w-auto sm:py-2"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

/** @deprecated Use TributeForm */
export const TributeEditForm = TributeForm;
