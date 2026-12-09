"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import {
  speechRecognitionSupported,
  startSpeechTranscript,
  TRIBUTE_SPEECH_LANGS,
  type TributeSpeechLang,
} from "@/lib/speech-transcript";

type Mode = "audio" | "video";

/** Safari/iOS often save an empty blob unless MediaRecorder uses a timeslice. */
function needsRecorderTimeslice(): boolean {
  if (typeof navigator === "undefined") return true;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|Edg|Chromium/.test(ua);
  return isIOS || isSafari;
}

function pickRecorderMime(mode: Mode): string | undefined {
  // Prefer mp4 for audio when available — timesliced WebM often only plays the
  // first cluster in <audio> (sounds like the first line of a poem).
  const candidates =
    mode === "audio"
      ? [
          "audio/mp4",
          "audio/aac",
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/ogg",
        ]
      : [
          "video/webm;codecs=vp9,opus",
          "video/webm;codecs=vp8,opus",
          "video/webm",
          "video/mp4",
        ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder !== "undefined" &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  // Let the browser pick a default (common on older Safari).
  return undefined;
}

function normalizeContentType(mode: Mode, raw: string | undefined): string {
  let contentType = (raw ?? "").split(";")[0].trim().toLowerCase();
  if (!contentType || contentType === "application/octet-stream") {
    contentType = mode === "audio" ? "audio/webm" : "video/webm";
  }
  if (mode === "audio" && !contentType.startsWith("audio/")) {
    // Some browsers label audio-only recordings as video/webm — force audio.
    contentType = contentType.includes("mp4") ? "audio/mp4" : "audio/webm";
  }
  if (mode === "video" && !contentType.startsWith("video/")) {
    contentType = contentType.includes("mp4") ? "video/mp4" : "video/webm";
  }
  return contentType;
}

function extensionFor(contentType: string): string {
  if (contentType.includes("mp4") || contentType.includes("m4a") || contentType.includes("aac")) {
    return "mp4";
  }
  if (contentType.includes("ogg")) return "ogg";
  if (contentType.includes("mpeg") || contentType.includes("mp3")) return "mp3";
  if (contentType.includes("wav")) return "wav";
  return "webm";
}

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
  enableTranscript = true,
  defaultSpeechLang = "ta-IN",
}: {
  memorialId: string;
  /**
   * Called after upload. `storageHtml` uses s3: keys for durable save;
   * `previewUrl` is a signed URL for immediate playback in the form.
   * `transcript` is live speech-to-text when the browser supports it.
   */
  onUploaded: (payload: {
    storageHtml: string;
    previewUrl: string;
    kind: Mode;
    fileKey: string;
    transcript?: string;
  }) => void;
  disabled?: boolean;
  defaultMode?: Mode;
  /** Start with the recorder panel open (e.g. ?voice=1 or Add voice). */
  defaultOpen?: boolean;
  title?: string;
  hint?: string;
  openLabel?: string;
  /** Live speech→text while recording (Tamil / English / Sinhala). */
  enableTranscript?: boolean;
  defaultSpeechLang?: TributeSpeechLang;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [speechLang, setSpeechLang] =
    useState<TributeSpeechLang>(defaultSpeechLang);
  const [wantTranscript, setWantTranscript] = useState(enableTranscript);
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  /** Live STT status — separate from recording/upload errors. */
  const [transcriptNotice, setTranscriptNotice] = useState<string | null>(null);
  const [transcriptLive, setTranscriptLive] = useState(false);
  /** Detect after mount — SSR has no window.SpeechRecognition. */
  const [sttSupported, setSttSupported] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordedBlobRef = useRef<Blob | null>(null);
  const recordedMimeRef = useRef<string>("");
  const streamRef = useRef<MediaStream | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const stopTranscriptRef = useRef<(() => void) | null>(null);
  const transcriptRef = useRef("");
  const canTranscribe = wantTranscript && sttSupported;

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    setSttSupported(speechRecognitionSupported());
  }, []);

  useEffect(() => {
    if (open && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stopTranscriptRef.current?.();
      stopTranscriptRef.current = null;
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

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    recordedBlobRef.current = null;
    recordedMimeRef.current = "";
  }

  function stopTranscript() {
    stopTranscriptRef.current?.();
    stopTranscriptRef.current = null;
    setInterimTranscript("");
    setTranscriptLive(false);
  }

  function startTranscript() {
    stopTranscript();
    if (!canTranscribe) return;
    // Keep any text the user already typed; append live speech after it.
    transcriptRef.current = transcriptDraft.trim();
    setInterimTranscript("");
    setTranscriptNotice(null);
    setTranscriptLive(true);
    stopTranscriptRef.current = startSpeechTranscript(speechLang, {
      onFinal: (text) => {
        const next = `${transcriptRef.current} ${text}`.replace(/\s+/g, " ").trim();
        transcriptRef.current = next;
        setTranscriptDraft(next);
      },
      onInterim: setInterimTranscript,
      onError: (message) => {
        setTranscriptLive(false);
        setTranscriptNotice(message);
      },
    });
  }

  async function startRecording() {
    setError(null);
    setTranscriptNotice(null);
    clearPreview();
    if (typeof MediaRecorder === "undefined") {
      setError("This browser cannot record audio/video. Try Chrome or Safari 14.3+.");
      return;
    }
    try {
      // Grant mic first — Web Speech often returns service-not-allowed if it
      // starts before the page has an active media permission.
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

      const mime = pickRecorderMime(mode);
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        // Final dataavailable from stop() can arrive just before onstop; defer
        // so we do not finalize an empty chunk list on Safari.
        window.setTimeout(() => {
          stopTranscript();
          const mimeBase = mime ? mime.split(";")[0] : "";
          const recorderMime = recorder.mimeType
            ? recorder.mimeType.split(";")[0]
            : "";
          const fallbackType =
            mimeBase ||
            recorderMime ||
            (mode === "audio" ? "audio/webm" : "video/webm");
          const firstChunk = chunksRef.current[0];
          const chunkType =
            firstChunk && firstChunk.type
              ? firstChunk.type.split(";")[0]
              : "";
          const blobType = normalizeContentType(
            mode,
            chunkType || fallbackType
          );
          const blob = new Blob(chunksRef.current, { type: blobType });
          recordedBlobRef.current = blob;
          recordedMimeRef.current = blobType;
          if (blob.size > 0) {
            const url = URL.createObjectURL(blob);
            setPreviewUrl(url);
          } else {
            setError(
              "Recording is empty — hold record a second longer, then try again."
            );
          }
          stopStream();
          if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
        }, 0);
      };
      mediaRecorderRef.current = recorder;
      // Chrome audio: no timeslice → one blob that plays fully.
      // Safari/iOS: timeslice required or the saved blob is often empty.
      // mp4 (preferred above) still plays fully with timeslice; WebM may not.
      if (mode === "audio" && !needsRecorderTimeslice()) {
        recorder.start();
      } else {
        recorder.start(250);
      }
      setRecording(true);

      // Start STT after the recorder is running (mic already granted).
      if (canTranscribe) {
        window.setTimeout(() => startTranscript(), 120);
      }
    } catch (err) {
      stopTranscript();
      setError(
        err instanceof Error
          ? err.message
          : "Could not access microphone/camera. Check browser permissions."
      );
      stopStream();
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      stopTranscript();
      setRecording(false);
      return;
    }
    setRecording(false);
    stopTranscript();
    try {
      recorder.requestData?.();
    } catch {
      /* older browsers */
    }
    // Brief delay so requestData can flush before stop on flaky WebKit builds.
    window.setTimeout(() => {
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          /* already stopped */
        }
      }
    }, 80);
  }

  async function uploadRecording() {
    const blob = recordedBlobRef.current;
    if (!blob) {
      setError("No recording to attach — record again, then Attach.");
      return;
    }
    if (blob.size <= 0) {
      setError("Recording is empty — hold record a second longer, then try again.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const mediaType = mode === "audio" ? "audio" : "video";
      const contentType = normalizeContentType(
        mode,
        recordedMimeRef.current || blob.type
      );
      const ext = extensionFor(contentType);

      const { fileKey, uploadUrl } = await api.tributes.presignMedia(memorialId, {
        mediaType,
        contentType,
        fileSize: blob.size,
        fileExtension: ext,
      });

      // Upload the same Blob we previewed — do not re-fetch the object URL
      // (Safari often returns an empty/wrong Content-Type that way).
      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: blob,
        headers: { "Content-Type": contentType },
      });
      if (!put.ok) {
        const detail = await put.text().catch(() => "");
        throw new Error(
          detail
            ? `Upload to storage failed (${put.status}): ${detail.slice(0, 180)}`
            : `Upload to storage failed (${put.status}). Check S3 CORS for this site.`
        );
      }

      const confirmed = await api.tributes.confirmMedia(memorialId, fileKey);
      const storageHtml =
        mode === "audio"
          ? `<p><audio controls src="s3:${fileKey}"></audio></p>`
          : `<p><video controls src="s3:${fileKey}" style="max-width:100%;border-radius:0.5rem"></video></p>`;
      const transcript =
        (transcriptDraft || transcriptRef.current).trim() || undefined;
      onUploaded({
        storageHtml,
        previewUrl: confirmed.mediaUrl || confirmed.imageUrl,
        kind: mode,
        fileKey,
        transcript: wantTranscript ? transcript : undefined,
      });
      clearPreview();
      transcriptRef.current = "";
      setTranscriptDraft("");
      setInterimTranscript("");
    } catch (err) {
      if (err instanceof ApiError) {
        const hint = /not allowed for photo/i.test(err.message)
          ? " Your live API is still on an old build. In AWS App Runner → your Kalvettu API service → Deploy → Deploy latest source (root: backend). After deploy, open /api/health and confirm apiRevision is tribute-av-upload-v2."
          : err.status === 404
            ? " Memorial may be private — sign in as admin, or make it public."
            : "";
        setError(`${err.message}${hint}`);
      } else {
        setError(err instanceof Error ? err.message : "Could not upload recording");
      }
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
              clearPreview();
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
          onClick={() => {
            clearPreview();
            setMode("audio");
          }}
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
          onClick={() => {
            clearPreview();
            setMode("video");
          }}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            mode === "video"
              ? "bg-maroon-700 text-white"
              : "border border-stone-300 bg-white text-stone-700"
          }`}
        >
          Video
        </button>
      </div>

      {enableTranscript && (
        <div className="mt-3 space-y-3 rounded-lg border border-maroon-200 bg-white p-3">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={wantTranscript}
              disabled={disabled || recording || busy}
              onChange={(e) => setWantTranscript(e.target.checked)}
              className="mt-0.5 rounded border-stone-300 text-maroon-700 focus:ring-maroon-500"
            />
            <span>
              <span className="block text-sm font-medium text-maroon-900">
                Transcribe to written text
              </span>
              <span className="block text-xs text-stone-500">
                Choose Tamil, English, or Sinhala. Live speech-to-text runs while
                you record (best in Chrome). You can also type or edit below.
              </span>
            </span>
          </label>

          {wantTranscript && (
            <>
              <div>
                <label
                  htmlFor="tribute-speech-lang"
                  className="block text-xs font-medium text-stone-600"
                >
                  Spoken language
                </label>
                <select
                  id="tribute-speech-lang"
                  value={speechLang}
                  disabled={disabled || recording || busy}
                  onChange={(e) =>
                    setSpeechLang(e.target.value as TributeSpeechLang)
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 sm:max-w-xs"
                >
                  {TRIBUTE_SPEECH_LANGS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {!sttSupported && (
                  <p className="mt-1 text-xs text-amber-800">
                    This browser cannot auto-transcribe. Type what you said in
                    the box below, or open this page in Google Chrome (HTTPS)
                    for live transcription.
                  </p>
                )}
                {transcriptNotice && (
                  <p className="mt-1 text-xs text-amber-800" role="status">
                    {transcriptNotice}
                  </p>
                )}
                {recording && transcriptLive && !transcriptNotice && (
                  <p className="mt-1 text-xs text-emerald-800" role="status">
                    Listening for speech…
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="tribute-transcript"
                  className="block text-xs font-medium text-stone-600"
                >
                  {recording && transcriptLive
                    ? "Transcript (live)"
                    : "Transcript (edit before attach)"}
                </label>
                <textarea
                  id="tribute-transcript"
                  rows={3}
                  value={
                    recording && transcriptLive && interimTranscript
                      ? `${transcriptDraft}${
                          transcriptDraft ? " " : ""
                        }${interimTranscript}`
                      : transcriptDraft
                  }
                  onChange={(e) => {
                    // Allow typing when live STT is unavailable or failed.
                    if (recording && transcriptLive) return;
                    setTranscriptDraft(e.target.value);
                    transcriptRef.current = e.target.value;
                  }}
                  readOnly={recording && transcriptLive}
                  placeholder={
                    sttSupported
                      ? "Text appears here as you speak — or type if live STT is unavailable…"
                      : "Type the words you spoke…"
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-cream-50 px-3 py-2 text-sm text-stone-800 placeholder:text-stone-400"
                />
              </div>
            </>
          )}
        </div>
      )}

      {mode === "video" && (
        <video
          ref={liveVideoRef}
          muted
          playsInline
          className="mt-3 aspect-video w-full max-w-md rounded-lg bg-black object-cover"
        />
      )}

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {!recording ? (
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => void startRecording()}
            className="w-full rounded-lg bg-maroon-700 px-3 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-1.5"
          >
            Start recording
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="w-full rounded-lg bg-red-700 px-3 py-2.5 text-sm text-white hover:bg-red-800 sm:w-auto sm:py-1.5"
          >
            Stop
          </button>
        )}
        {previewUrl && !recording && (
          <>
            {mode === "audio" ? (
              <audio src={previewUrl} controls className="w-full sm:h-10 sm:w-auto" />
            ) : (
              <video
                src={previewUrl}
                controls
                playsInline
                className="w-full max-h-48 rounded-lg sm:max-h-40"
              />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void uploadRecording()}
              className="w-full rounded-lg border border-maroon-300 bg-white px-3 py-2.5 text-sm font-medium text-maroon-800 hover:bg-maroon-50 disabled:opacity-50 sm:w-auto sm:py-1.5"
            >
              {busy ? "Uploading…" : "Attach to tribute"}
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="mt-2 break-words text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
