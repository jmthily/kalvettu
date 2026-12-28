/** Book read-aloud: speech synthesis plus embedded audio, in page order. */

export type Speakable =
  | { kind: "text"; text: string }
  | { kind: "media"; el: HTMLMediaElement };

/** Pick TTS language from script: Tamil, Sinhala, or English. */
export function detectSpeechLang(text: string): string {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0D80-\u0DFF]/.test(text)) return "si-LK";
  return "en-AU";
}

export function pickSpeechVoice(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;
  const normalized = lang.toLowerCase().replace("_", "-");
  const prefix = normalized.split("-")[0];
  return (
    voices.find((v) => v.lang.replace("_", "-").toLowerCase() === normalized) ??
    voices.find((v) =>
      v.lang.replace("_", "-").toLowerCase().startsWith(prefix)
    ) ??
    null
  );
}

export function ensureSpeechVoices(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      resolve();
      return;
    }
    if (window.speechSynthesis.getVoices().length > 0) {
      resolve();
      return;
    }
    const done = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", done);
      resolve();
    };
    window.speechSynthesis.addEventListener("voiceschanged", done);
    window.setTimeout(done, 500);
  });
}

/**
 * Build read-aloud queue: play <audio> when present; otherwise speak text.
 * Skip <video>. Inside [data-speak-block] with audio, play audio only (no TTS of transcript).
 */
export function collectSpeakable(root: HTMLElement): Speakable[] {
  const out: Speakable[] = [];

  function walkText(node: Node) {
    if (node instanceof HTMLElement) {
      if (node.matches("audio, video, button, a, script, style, .no-read, .no-print")) {
        return;
      }
      if (node.matches("br")) {
        out.push({ kind: "text", text: "\n" });
        return;
      }
      const isBlock = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE)$/i.test(
        node.tagName
      );
      for (const child of Array.from(node.childNodes)) walkText(child);
      if (isBlock) out.push({ kind: "text", text: "\n" });
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.replace(/[ \t\f\v]+/g, " ").trim();
      if (text) out.push({ kind: "text", text });
    }
  }

  function walk(node: Node) {
    if (!(node instanceof HTMLElement)) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent?.replace(/[ \t\f\v]+/g, " ").trim();
        if (text) out.push({ kind: "text", text });
      }
      return;
    }

    if (node.matches("video, button, a, script, style, .no-read, .no-print")) {
      return;
    }
    if (node.matches("audio")) {
      out.push({ kind: "media", el: node as HTMLMediaElement });
      return;
    }
    if (node.matches("br")) {
      out.push({ kind: "text", text: "\n" });
      return;
    }

    // Tribute (or similar): audio wins over reading the written message.
    if (node.matches("[data-speak-block]")) {
      const audios = node.querySelectorAll<HTMLAudioElement>("audio");
      if (audios.length > 0) {
        audios.forEach((el) => out.push({ kind: "media", el }));
        return;
      }
      walkText(node);
      out.push({ kind: "text", text: "\n" });
      return;
    }

    const isBlock = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE)$/i.test(
      node.tagName
    );
    for (const child of Array.from(node.childNodes)) walk(child);
    if (isBlock) out.push({ kind: "text", text: "\n" });
  }

  walk(root);

  const merged: Speakable[] = [];
  for (const item of out) {
    const last = merged[merged.length - 1];
    if (item.kind === "text" && last?.kind === "text") {
      const join =
        last.text.endsWith("\n") || item.text.startsWith("\n") ? "" : " ";
      last.text = `${last.text}${join}${item.text}`
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n[ \t]+/g, "\n");
    } else {
      merged.push(item);
    }
  }
  return merged.filter(
    (item) => item.kind === "media" || item.text.replace(/\s+/g, "").length > 0
  );
}

/** Chrome/Safari often truncate a single long SpeechSynthesisUtterance (e.g. a poem). */
export function splitSpeechChunks(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const byLine = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const line of byLine) {
    // Further split very long lines on sentence boundaries.
    const parts = line.match(/[^.!?。！？]+[.!?。！？]*|[^.!?。！？]+$/g) ?? [line];
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      // Keep chunks short enough that engines do not silently stop mid-speak.
      if (trimmed.length <= 180) {
        chunks.push(trimmed);
      } else {
        for (let i = 0; i < trimmed.length; i += 160) {
          const slice = trimmed.slice(i, i + 160).trim();
          if (slice) chunks.push(slice);
        }
      }
    }
  }
  return chunks;
}

export function speakChunk(
  text: string,
  lang: string,
  shouldAbort: () => boolean
): Promise<void> {
  return new Promise((resolve) => {
    if (
      shouldAbort() ||
      !text.trim() ||
      typeof window === "undefined" ||
      !window.speechSynthesis
    ) {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95;
    const voice = pickSpeechVoice(lang);
    if (voice) utterance.voice = voice;
    // Chrome bug: synthesis pauses forever after ~15s unless nudged.
    const keepAlive = window.setInterval(() => {
      if (shouldAbort() || !window.speechSynthesis.speaking) return;
      window.speechSynthesis.pause();
      window.speechSynthesis.resume();
    }, 8000);
    const done = () => {
      window.clearInterval(keepAlive);
      resolve();
    };
    utterance.onend = done;
    utterance.onerror = done;
    window.speechSynthesis.speak(utterance);
  });
}

export async function speakText(
  text: string,
  shouldAbort: () => boolean
): Promise<void> {
  if (
    shouldAbort() ||
    !text.trim() ||
    typeof window === "undefined" ||
    !window.speechSynthesis
  ) {
    return;
  }
  await ensureSpeechVoices();
  if (shouldAbort()) return;
  const chunks = splitSpeechChunks(text);
  for (const chunk of chunks) {
    if (shouldAbort()) return;
    const lang = detectSpeechLang(chunk);
    await speakChunk(chunk, lang, shouldAbort);
  }
}

export function playMediaElement(
  el: HTMLMediaElement,
  shouldAbort: () => boolean
): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearInterval(onAbort);
      el.removeEventListener("ended", finish);
      el.removeEventListener("error", finish);
      resolve();
    };
    const onAbort = window.setInterval(() => {
      if (!shouldAbort()) return;
      el.pause();
      finish();
    }, 50);
    if (shouldAbort()) {
      el.pause();
      finish();
      return;
    }
    el.addEventListener("ended", finish);
    el.addEventListener("error", finish);
    try {
      el.currentTime = 0;
    } catch {
      // ignore seek errors on some streams
    }
    void el.play().catch(() => finish());
  });
}
