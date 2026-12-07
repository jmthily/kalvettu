"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type Mode = "audio" | "video";

/**
 * Record a short voice note or video memory and upload it for embedding in a tribute.
 */
export function TributeMediaRecorder({
  memorialId,
  onUploaded,
  disabled,
  defaultMode = "audio",
  defaultOpen = false,
  title = "Record a voice or video memory",
  hint = "Optional. Your recording is uploaded with the tribute and appears after approval.",
  openLabel = "Add voice or video",
}: {
  memorialId: string;
  /**
   * Called after upload. `storageHtml` uses s3: keys for durable save;
   * `previewUrl` is a signed URL for immediate playback in the form.
   */
  onUploaded: (payload: {
    storageHtml: string;
    previewUrl: string;
    kind: Mode;
    fileKey: string;
  }) => void;
  disabled?: boolean;
  defaultMode?: Mode;
  /** Start with the recorder panel open (e.g. ?voice=1 or Add voice). */
  defaultOpen?: boolean;
  title?: string;
  hint?: string;
  openLabel?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    if (open && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stopStream();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cleanup only on unmount
  }, []);

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
  }

  async function startRecording() {
    setError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        mode === "audio"
          ? { audio: true }
          : { audio: true, video: { facingMode: "user" } }
      );
      streamRef.current = stream;
      if (mode === "video" && liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        void liveVideoRef.current.play();
      }

      const mime =
        mode === "audio"
          ? MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : "audio/webm"
          : MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
            ? "video/webm;codecs=vp9,opus"
            : "video/webm";

      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mime.split(";")[0] });
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        stopStream();
        if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not access microphone/camera. Check browser permissions."
      );
      stopStream();
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  async function uploadRecording() {
    if (!previewUrl) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await fetch(previewUrl).then((r) => r.blob());
      const mediaType = mode === "audio" ? "audio" : "video";
      // Force a MIME that matches the recorder mode — empty blob.type used to
      // fall through and get validated as photo on the API.
      const rawType =
        blob.type && blob.type !== "application/octet-stream"
          ? blob.type
          : mode === "audio"
            ? "audio/webm"
            : "video/webm";
      let contentType = rawType.split(";")[0].trim().toLowerCase();
      if (mode === "audio" && !contentType.startsWith("audio/")) {
        contentType = "audio/webm";
      }
      if (mode === "video" && !contentType.startsWith("video/")) {
        contentType = "video/webm";
      }
      const ext = contentType.includes("mp4")
        ? "mp4"
        : contentType.includes("ogg")
          ? "ogg"
          : "webm";

      const { fileKey, uploadUrl } = await api.tributes.presignMedia(memorialId, {
        mediaType,
        contentType,
        fileSize: blob.size,
        fileExtension: ext,
      });
      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: blob,
        headers: { "Content-Type": contentType },
      });
      if (!put.ok) throw new Error("Upload to storage failed");

      const confirmed = await api.tributes.confirmMedia(memorialId, fileKey);
      // Persist stable s3: key — signed URLs expire and break playback later.
      const storageHtml =
        mode === "audio"
          ? `<p><audio controls src="s3:${fileKey}"></audio></p>`
          : `<p><video controls src="s3:${fileKey}" style="max-width:100%;border-radius:0.5rem"></video></p>`;
      onUploaded({
        storageHtml,
        previewUrl: confirmed.mediaUrl,
        kind: mode,
        fileKey,
      });
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload recording");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2.5 text-sm font-medium text-maroon-800 hover:bg-maroon-100 disabled:opacity-50"
      >
        <span aria-hidden>🎙</span>
        {openLabel}
      </button>
    );
  }

  return (
    <div
      ref={panelRef}
      className="rounded-xl border border-maroon-200 bg-maroon-50/40 p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-maroon-800">{title}</p>
          <p className="mt-1 text-xs text-stone-500">{hint}</p>
        </div>
        {!recording && !busy && (
          <button
            type="button"
            onClick={() => {
              stopStream();
              setOpen(false);
            }}
            className="text-xs text-stone-500 underline hover:text-stone-700"
          >
            Close
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled || recording || busy}
          onClick={() => setMode("audio")}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            mode === "audio"
              ? "bg-maroon-700 text-white"
              : "border border-stone-300 bg-white text-stone-700"
          }`}
        >
          Voice
        </button>
        <button
          type="button"
          disabled={disabled || recording || busy}
          onClick={() => setMode("video")}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            mode === "video"
              ? "bg-maroon-700 text-white"
              : "border border-stone-300 bg-white text-stone-700"
          }`}
        >
          Video
        </button>
      </div>

      {mode === "video" && (
        <video
          ref={liveVideoRef}
          muted
          playsInline
          className="mt-3 aspect-video w-full max-w-md rounded-lg bg-black object-cover"
        />
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!recording ? (
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => void startRecording()}
            className="rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            Start recording
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="rounded-lg bg-red-700 px-3 py-1.5 text-sm text-white hover:bg-red-800"
          >
            Stop
          </button>
        )}
        {previewUrl && !recording && (
          <>
            {mode === "audio" ? (
              <audio src={previewUrl} controls className="h-10" />
            ) : (
              <video src={previewUrl} controls className="max-h-40 rounded-lg" />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void uploadRecording()}
              className="rounded-lg border border-maroon-300 bg-white px-3 py-1.5 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
            >
              {busy ? "Uploading…" : "Attach to tribute"}
            </button>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
