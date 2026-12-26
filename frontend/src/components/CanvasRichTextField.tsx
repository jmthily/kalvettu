"use client";

import { useEffect, useRef } from "react";
import {
  KALVETTU_FONT_OPTIONS,
  resolveKalvettuFontFamily,
  type KalvettuFontKey,
} from "@/lib/kalvettu-book-config";
import {
  isHtmlContent,
  sanitizeTributeHtml,
  stripHtml,
  toEditorHtml,
} from "@/lib/tribute-html";

function editorHtmlFromValue(html: string | undefined, text: string | undefined) {
  const raw = html?.trim() || text || "";
  if (!raw) return "";
  return sanitizeTributeHtml(toEditorHtml(raw));
}

export function CanvasRichTextField({
  html,
  text,
  disabled = false,
  wholeBold = false,
  wholeItalic = false,
  wholeFont = "serif",
  onChange,
  onWholeFormat,
  allowSelectionSize = false,
  editorClassName = "",
}: {
  html?: string;
  text?: string;
  disabled?: boolean;
  wholeBold?: boolean;
  wholeItalic?: boolean;
  wholeFont?: KalvettuFontKey;
  allowSelectionSize?: boolean;
  editorClassName?: string;
  onChange: (next: { html: string; text: string }) => void;
  onWholeFormat?: (patch: {
    bold?: boolean;
    italic?: boolean;
    font?: KalvettuFontKey;
  }) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedRef = useRef("");

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const next = editorHtmlFromValue(html, text);
    if (next === lastEmittedRef.current && editor.innerHTML) return;
    if (editor.innerHTML === next) {
      lastEmittedRef.current = next;
      return;
    }
    editor.innerHTML = next;
    lastEmittedRef.current = next;
  }, [html, text]);

  function emitFromEditor() {
    const editor = editorRef.current;
    if (!editor) return;
    const nextHtml = sanitizeTributeHtml(editor.innerHTML);
    const nextText = stripHtml(nextHtml);
    lastEmittedRef.current = nextHtml;
    onChange({ html: nextHtml, text: nextText });
  }

  function saveSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) return;
    savedRangeRef.current = range.cloneRange();
  }

  function restoreSelection() {
    const range = savedRangeRef.current;
    const sel = window.getSelection();
    if (!range || !sel) return;
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function selectedRange(): Range | null {
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) return null;
    return range;
  }

  function applyCommand(command: "bold" | "italic") {
    if (disabled) return;
    editorRef.current?.focus();
    const range = selectedRange();
    if (!range) {
      onWholeFormat?.(
        command === "bold" ? { bold: !wholeBold } : { italic: !wholeItalic }
      );
      return;
    }
    document.execCommand(command, false);
    saveSelection();
    emitFromEditor();
  }

  function applySelectionSize(size: string) {
    if (disabled) return;
    editorRef.current?.focus();
    const range = selectedRange();
    if (!range) return;
    const span = document.createElement("span");
    span.style.fontSize = size;
    try {
      span.appendChild(range.extractContents());
      range.insertNode(span);
      const next = document.createRange();
      next.selectNodeContents(span);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(next);
      saveSelection();
      emitFromEditor();
    } catch {
      emitFromEditor();
    }
  }

  function applyFont(fontKey: KalvettuFontKey) {
    if (disabled) return;
    editorRef.current?.focus();
    const range = selectedRange();
    if (!range) {
      onWholeFormat?.({ font: fontKey });
      return;
    }
    const span = document.createElement("span");
    span.style.fontFamily = resolveKalvettuFontFamily(fontKey);
    try {
      span.appendChild(range.extractContents());
      range.insertNode(span);
      const next = document.createRange();
      next.selectNodeContents(span);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(next);
      saveSelection();
      emitFromEditor();
    } catch {
      emitFromEditor();
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-stone-500">
        {allowSelectionSize
          ? "Select a line or words, then use Bold, Italic, Size, or Font."
          : "Select a line or words, then use Bold, Italic, or Font."}
      </p>
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        contentEditable={!disabled}
        suppressContentEditableWarning
        onInput={emitFromEditor}
        onMouseUp={saveSelection}
        onKeyUp={saveSelection}
        onBlur={saveSelection}
        className={`kalvettu-canvas-text min-h-[5.5rem] w-full rounded border border-stone-300 px-2 py-1.5 text-xs text-stone-800 outline-none focus:border-maroon-400 ${
          disabled ? "bg-stone-50 text-stone-500" : "bg-white"
        } ${editorClassName}`}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyCommand("bold")}
          className={`rounded border px-2 py-0.5 font-bold ${
            wholeBold
              ? "border-maroon-600 bg-maroon-50 text-maroon-900"
              : "border-stone-300 text-stone-600"
          }`}
        >
          B
        </button>
        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyCommand("italic")}
          className={`rounded border px-2 py-0.5 italic ${
            wholeItalic
              ? "border-maroon-600 bg-maroon-50 text-maroon-900"
              : "border-stone-300 text-stone-600"
          }`}
        >
          I
        </button>
        {allowSelectionSize
          ? (
              [
                ["Small", "0.85em"],
                ["Normal", "1em"],
                ["Large", "1.35em"],
              ] as const
            ).map(([label, size]) => (
              <button
                key={label}
                type="button"
                disabled={disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applySelectionSize(size)}
                className="rounded border border-stone-300 px-2 py-0.5 text-stone-600"
              >
                {label}
              </button>
            ))
          : null}
        <select
          disabled={disabled}
          value={wholeFont}
          onMouseDown={saveSelection}
          onChange={(e) => applyFont(e.target.value as KalvettuFontKey)}
          className="min-w-[10rem] flex-1 rounded border border-stone-300 bg-white px-2 py-1 text-xs"
        >
          {(["Default", "Tamil", "English"] as const).map((grp) => (
            <optgroup key={grp} label={`${grp} fonts`}>
              {KALVETTU_FONT_OPTIONS.filter((f) => f.group === grp).map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      {!isHtmlContent(html ?? "") && !text?.trim() ? (
        <p className="text-[11px] text-stone-400">Type the page text here.</p>
      ) : null}
    </div>
  );
}
