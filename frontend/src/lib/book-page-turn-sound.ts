"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  return audioCtx;
}

/** Soft paper rustle timed to the book leaf turn animation. */
export function playBookPageTurnSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    void ctx.resume();

    const duration = 0.4;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const t = i / length;
      const attack = t < 0.06 ? t / 0.06 : 1;
      const decay = Math.pow(1 - t, 1.55);
      const flutter = 0.7 + 0.3 * Math.sin(t * Math.PI * 8);
      data[i] = (Math.random() * 2 - 1) * attack * decay * flutter;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.75;
    band.frequency.setValueAtTime(1900, ctx.currentTime);
    band.frequency.exponentialRampToValueAtTime(720, ctx.currentTime + duration);

    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 380;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(band);
    band.connect(high);
    high.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  } catch {
    /* Ignore browsers that block or lack Web Audio. */
  }
}
