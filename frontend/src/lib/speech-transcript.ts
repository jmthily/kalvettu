/** Languages offered for live speech→text while recording a memory. */
export type TributeSpeechLang = "ta-IN" | "en-AU" | "si-LK";

export const TRIBUTE_SPEECH_LANGS: {
  value: TributeSpeechLang;
  label: string;
}[] = [
  { value: "ta-IN", label: "Tamil" },
  { value: "en-AU", label: "English" },
  { value: "si-LK", label: "Sinhala" },
];

/** Errors where restarting recognition will not help. */
const FATAL_SPEECH_ERRORS = new Set([
  "not-allowed",
  "service-not-allowed",
  "language-not-supported",
  "network",
]);

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  if (!window.isSecureContext) return false;
  return getSpeechRecognitionCtor() !== null;
}

function messageForSpeechError(code: string): string {
  switch (code) {
    case "not-allowed":
      return "Microphone permission is needed for live transcription. Allow the mic, or type the words below.";
    case "service-not-allowed":
      return "Live transcription is blocked in this browser (speech service not allowed). Use Google Chrome on HTTPS, or type the memory below — your recording still attaches.";
    case "network":
      return "Live transcription needs a network connection to the browser speech service. Check your connection, or type below.";
    case "language-not-supported":
      return "This browser cannot transcribe the selected language. Try English, or type below.";
    case "audio-capture":
      return "Could not capture audio for transcription. Close other apps using the mic, or type below.";
    default:
      return `Live transcription paused (${code || "error"}). You can keep recording and type the words below.`;
  }
}

/**
 * Start continuous speech recognition. Returns a stop function.
 * Final segments are reported via onFinal; interim via onInterim.
 */
export function startSpeechTranscript(
  lang: TributeSpeechLang,
  handlers: {
    onFinal: (text: string) => void;
    onInterim?: (text: string) => void;
    onError?: (message: string) => void;
  }
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    handlers.onError?.(
      "Live transcription is not supported in this browser. Try Chrome, or type the memory."
    );
    return () => undefined;
  }

  if (typeof window !== "undefined" && !window.isSecureContext) {
    handlers.onError?.(
      "Live transcription needs HTTPS (or localhost). Type the memory below."
    );
    return () => undefined;
  }

  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  if (typeof recognition.maxAlternatives === "number") {
    recognition.maxAlternatives = 1;
  }

  let stopped = false;
  let fatal = false;

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript ?? "";
      if (event.results[i].isFinal) {
        handlers.onFinal(piece);
      } else {
        interim += piece;
      }
    }
    if (interim) handlers.onInterim?.(interim);
  };

  recognition.onerror = (event) => {
    const code = event.error ?? "";
    if (code === "aborted" || code === "no-speech") return;
    if (FATAL_SPEECH_ERRORS.has(code)) {
      fatal = true;
      stopped = true;
    }
    handlers.onError?.(messageForSpeechError(code));
  };

  recognition.onend = () => {
    // Keep listening until we explicitly stop (browsers end sessions periodically).
    // Never restart after a fatal error — that loops "service-not-allowed".
    if (stopped || fatal) return;
    try {
      recognition.start();
    } catch {
      /* already started */
    }
  };

  try {
    recognition.start();
  } catch {
    handlers.onError?.("Could not start transcription. Type the memory below.");
  }

  return () => {
    stopped = true;
    recognition.onend = null;
    recognition.onerror = null;
    recognition.onresult = null;
    try {
      recognition.stop();
    } catch {
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    }
  };
}

export function escapeTranscriptHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Wrap plain transcript lines as simple HTML paragraphs. */
export function transcriptToHtml(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return `<p>${escapeTranscriptHtml(cleaned)}</p>`;
}
