"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import {
  RichTextEditor,
  type RichTextEditorHandle,
} from "@/components/RichTextEditor";
import { TributeMediaRecorder } from "@/components/TributeMediaRecorder";
import { LocationInput } from "@/components/LocationInput";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
import {
  countTributeImages,
  MAX_TRIBUTE_AV,
  MAX_TRIBUTE_IMAGES,
  mergeTributeHtml,
  stripHtml,
} from "@/lib/tribute-html";
import { transcriptToHtml } from "@/lib/speech-transcript";
import type { Memorial } from "@/lib/types";
import { getPlan, planHasFeature } from "@/lib/plans";

type AvAttachment = {
  storageHtml: string;
  previewUrl: string;
  kind: "audio" | "video";
};

export default function ContributePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-cream-50">
          <SiteHeader />
          <p className="flex flex-1 items-center justify-center p-12 text-center text-stone-500">
            Loading…
          </p>
          <SiteFooter />
        </div>
      }
    >
      <ContributeForm />
    </Suspense>
  );
}

function ContributeForm() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const voiceFirst = searchParams.get("voice") === "1";
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textHtml, setTextHtml] = useState("");
  const [attachments, setAttachments] = useState<AvAttachment[]>([]);
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const editorApiRef = useRef<RichTextEditorHandle | null>(null);

  useEffect(() => {
    api.memorials.getPublic(slug).then(setMemorial).catch(() => setMemorial(null));
  }, [slug]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!memorial) return;

    const message = mergeTributeHtml(
      textHtml,
      attachments.map((a) => a.storageHtml)
    );
    const hasText = stripHtml(textHtml).length > 0;
    const hasAv = attachments.length > 0;
    const hasImages = countTributeImages(textHtml) > 0;
    const allowAvSubmit =
      Boolean(memorial.features?.includes("tributeAudioVideo")) ||
      planHasFeature(memorial.plan, "tributeMediaFull");
    const allowImagesSubmit =
      (memorial.tributeImageLimit ?? getPlan(memorial.plan).maxTributeImages) >
        0;
    if (!allowAvSubmit && hasAv) {
      setError("This memorial accepts written tributes only.");
      return;
    }
    if (!allowImagesSubmit && hasImages) {
      setError("This memorial accepts written tributes only.");
      return;
    }
    if (!hasText && !hasAv && !hasImages) {
      setError(
        allowAvSubmit
          ? "Please write your memory or attach a voice/video recording."
          : "Please write your memory."
      );
      return;
    }
    if (countTributeImages(textHtml) > MAX_TRIBUTE_IMAGES) {
      setError(`Please use at most ${MAX_TRIBUTE_IMAGES} images in your memory.`);
      return;
    }
    if (attachments.length > MAX_TRIBUTE_AV) {
      setError(`Please use at most ${MAX_TRIBUTE_AV} voice or video recordings.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    try {
      await api.tributes.create(memorial.memorialId, {
        name: String(fd.get("name")),
        relationship: String(fd.get("relationship") || ""),
        location: location.trim() || undefined,
        message,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit tribute");
    } finally {
      setSubmitting(false);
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
      setError(`You can add up to ${MAX_TRIBUTE_AV} voice or video recordings.`);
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
    // Fill written message from speech when empty — typing is optional for voice/video.
    const transcriptHtml = payload.transcript
      ? transcriptToHtml(payload.transcript)
      : "";
    if (transcriptHtml && !stripHtml(textHtml)) {
      editorApiRef.current?.setHtml(transcriptHtml);
      setTextHtml(transcriptHtml);
    }
  }

  if (!memorial) {
    return (
      <div className="flex min-h-screen flex-col bg-cream-50">
        <SiteHeader />
        <p className="flex flex-1 items-center justify-center p-12 text-center text-stone-500">
          Loading…
        </p>
        <SiteFooter />
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex min-h-screen flex-col bg-cream-50">
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="max-w-md text-center">
            <h1 className="font-serif text-2xl text-maroon-800">Thank you</h1>
            <p className="mt-4 text-stone-600">
              Your memory will appear on the tribute wall after family approval.
            </p>
            <Link
              href={`/memorial/${slug}`}
              className="mt-6 inline-block text-maroon-700 underline"
            >
              Back to {memorial.fullName}
            </Link>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const allowAv =
    Boolean(memorial.features?.includes("tributeAudioVideo")) ||
    planHasFeature(memorial.plan, "tributeMediaFull");
  const allowImages =
    (memorial.tributeImageLimit ?? getPlan(memorial.plan).maxTributeImages) > 0;

  const recorder = allowAv ? (
    <div className="space-y-3">
      <TributeMediaRecorder
        memorialId={memorial.memorialId}
        disabled={submitting}
        defaultOpen={voiceFirst}
        defaultMode="audio"
        openLabel="Voice a new memory"
        title="Voice a new memory"
        hint="Turn on Transcribe, pick Tamil / English / Sinhala, then Record → Attach → Submit."
        enableTranscript
        onUploaded={attachRecording}
      />
      {attachments.length > 0 && (
        <div className="space-y-2 rounded-xl border border-maroon-200 bg-maroon-50/50 p-3">
          <p className="text-xs font-medium text-maroon-800">
            Attached ({attachments.length}) — submit to send for family approval
          </p>
          {attachments.map((item, index) => (
            <div key={`av-${index}`} className="rounded-lg bg-white p-3">
              <p className="mb-2 text-xs uppercase tracking-wide text-stone-500">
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
                className="mt-2 text-xs text-red-700 underline"
              >
                Delete recording
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  ) : null;

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      <div className="flex-1 px-4 py-8 sm:py-12">
        <div className="mx-auto max-w-2xl">
          <nav className="break-words text-sm text-stone-500" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-maroon-700">
              Home
            </Link>
            <span className="mx-2">/</span>
            <Link
              href={`/memorial/${slug}`}
              className="inline break-words hover:text-maroon-700"
            >
              {memorial.fullName}
            </Link>
            <span className="mx-2">/</span>
            <span className="text-stone-700">Share a memory</span>
          </nav>
          <h1 className="mt-4 break-words font-serif text-xl text-maroon-800 sm:text-2xl">
            {voiceFirst && allowAv
              ? `Voice a memory of ${memorial.fullName}`
              : `Share a memory of ${memorial.fullName}`}
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            {!allowAv
              ? "Write a tribute. It appears after family approval."
              : voiceFirst
              ? "Record a voice or video memory — choose the spoken language for transcription. Typing is optional."
              : "Write a tribute, record your voice or video, or both. Voice and video appear after family approval."}
          </p>
          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
          >
            <FormInput
              label="Tribute from (your name)"
              name="name"
              required
              placeholder="Who is this memory from?"
            />
            <FormInput
              label="Your relationship to them"
              name="relationship"
              placeholder="e.g. niece, childhood friend"
            />
            <LocationInput value={location} onChange={setLocation} />
            {voiceFirst && recorder}
            <RichTextEditor
              memorialId={memorial.memorialId}
              allowImages={allowImages}
              onChange={setTextHtml}
              editorApiRef={editorApiRef}
              label={
                voiceFirst
                  ? "Written message (optional — filled from speech when available)"
                  : "Your memory"
              }
              placeholder={
                voiceFirst
                  ? "Optional. Leave blank if the recording + transcript is enough…"
                  : "Share a story, blessing, or message…"
              }
              required={!voiceFirst && attachments.length === 0}
            />
            {!voiceFirst && recorder}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-maroon-700 py-2.5 font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {submitting ? "Submitting…" : "Submit"}
            </button>
          </form>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
