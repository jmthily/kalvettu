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

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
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
  return getSpeechRecognitionCtor() !== null;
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

  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;

  let stopped = false;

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
    if (code === "not-allowed") {
      handlers.onError?.(
        "Microphone permission is needed for transcription."
      );
      return;
    }
    handlers.onError?.(`Transcription paused (${code || "error"}).`);
  };

  recognition.onend = () => {
    // Keep listening until we explicitly stop (browsers end sessions periodically).
    if (!stopped) {
      try {
        recognition.start();
      } catch {
        /* already started */
      }
    }
  };

  try {
    recognition.start();
  } catch {
    handlers.onError?.("Could not start transcription.");
  }

  return () => {
    stopped = true;
    recognition.onend = null;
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
