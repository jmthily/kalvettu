"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  collectSpeakable,
  ensureSpeechVoices,
  playMediaElement,
  speakText,
} from "@/lib/book-read-aloud";

export function useBookReadAloud({
  page,
  articleRef,
  bookScrollRef,
}: {
  page: number;
  articleRef: RefObject<HTMLElement | null>;
  bookScrollRef: RefObject<HTMLDivElement | null>;
}) {
  const [reading, setReading] = useState(false);
  const abortReadRef = useRef(false);

  useEffect(() => {
    return () => {
      abortReadRef.current = true;
      window.speechSynthesis?.cancel();
    };
  }, []);

  function stopReading() {
    abortReadRef.current = true;
    window.speechSynthesis?.cancel();
    window.setTimeout(() => window.speechSynthesis?.cancel(), 0);
    const root = articleRef.current ?? bookScrollRef.current;
    root?.querySelectorAll("audio, video").forEach((node) => {
      const media = node as HTMLMediaElement;
      media.pause();
    });
    setReading(false);
  }

  async function readAloud() {
    if (reading) {
      stopReading();
      return;
    }
    // Prefer the visible page; fall back to the book scroller.
    const root =
      articleRef.current ??
      bookScrollRef.current?.querySelector<HTMLElement>(
        `[data-book-page="${page}"]`
      ) ??
      null;
    if (!root) return;
    abortReadRef.current = false;
    setReading(true);
    root.querySelectorAll("audio, video").forEach((node) => {
      (node as HTMLMediaElement).pause();
    });
    await ensureSpeechVoices();
    const items = collectSpeakable(root);
    const shouldAbort = () => abortReadRef.current;
    for (const item of items) {
      if (shouldAbort()) break;
      if (item.kind === "text") {
        await speakText(item.text, shouldAbort);
      } else {
        await playMediaElement(item.el, shouldAbort);
      }
    }
    setReading(false);
  }

  return { reading, readAloud, stopReading };
}
