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

type TextAlign = "left" | "center" | "right";

function editorHtmlFromValue(html: string | undefined, text: string | undefined) {
  const raw = html?.trim() || text || "";
  if (!raw) return "";
  return sanitizeTributeHtml(toEditorHtml(raw));
}

function closestBlock(node: Node | null, editor: HTMLElement): HTMLElement | null {
  let el =
    node?.nodeType === Node.ELEMENT_NODE
      ? (node as HTMLElement)
      : node?.parentElement ?? null;
  while (el && el !== editor) {
    if (/^(P|DIV|H3|H4|LI)$/.test(el.tagName)) return el;
    el = el.parentElement;
  }
  return null;
}

function lineBounds(block: HTMLElement, node: Node, offset: number) {
  const points: { node: Node; offset: number }[] = [];
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_ALL);
  let current: Node | null = walker.nextNode();
  while (current) {
    if (current.nodeName === "BR") {
      points.push({ node: current, offset: 0 });
    }
    current = walker.nextNode();
  }
  const caret = document.createRange();
  try {
    caret.setStart(node, offset);
    caret.collapse(true);
  } catch {
    caret.selectNodeContents(block);
    caret.collapse(true);
  }
  let startNode: Node = block;
  let startOffset = 0;
  let endNode: Node = block;
  let endOffset = block.childNodes.length;
  for (const point of points) {
    const marker = document.createRange();
    marker.setStart(point.node, 0);
    marker.collapse(true);
    if (caret.compareBoundaryPoints(Range.START_TO_START, marker) >= 0) {
      startNode = point.node;
      startOffset = 1;
      continue;
    }
    endNode = point.node;
    endOffset = 0;
    break;
  }
  const range = document.createRange();
  if (startNode === block) range.setStart(block, 0);
  else range.setStartAfter(startNode);
  if (endNode === block) range.setEnd(block, block.childNodes.length);
  else range.setEndBefore(endNode);
  return range;
}

function wrapRangeInParagraph(
  range: Range,
  align?: TextAlign
): HTMLParagraphElement {
  const p = document.createElement("p");
  if (align) p.style.textAlign = align;
  const contents = range.extractContents();
  p.appendChild(contents);
  if (!p.textContent?.trim() && !p.querySelector("br,img")) {
    p.appendChild(document.createElement("br"));
  }
  range.insertNode(p);
  return p;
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
  allowSelectionAlign = false,
  selectionFormatOnly = false,
  editorClassName = "",
}: {
  html?: string;
  text?: string;
  disabled?: boolean;
  wholeBold?: boolean;
  wholeItalic?: boolean;
  wholeFont?: KalvettuFontKey;
  allowSelectionSize?: boolean;
  allowSelectionAlign?: boolean;
  selectionFormatOnly?: boolean;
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

  function selectedRange(allowCollapsed = false): Range | null {
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    if (!allowCollapsed && sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) return null;
    return range;
  }

  function currentLineRange(): Range | null {
    const editor = editorRef.current;
    const range = selectedRange(true);
    if (!editor || !range) return null;
    const block = closestBlock(range.startContainer, editor);
    if (!block) return range;
    return lineBounds(block, range.startContainer, range.startOffset);
  }

  function workingRange(): Range | null {
    return selectedRange() ?? (selectionFormatOnly ? currentLineRange() : null);
  }

  function applyCommand(command: "bold" | "italic") {
    if (disabled) return;
    editorRef.current?.focus();
    const range = workingRange();
    if (!range) {
      if (selectionFormatOnly) return;
      onWholeFormat?.(
        command === "bold" ? { bold: !wholeBold } : { italic: !wholeItalic }
      );
      return;
    }
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    document.execCommand(command, false);
    saveSelection();
    emitFromEditor();
  }

  function wrapSelection(apply: (span: HTMLSpanElement) => void) {
    const range = workingRange();
    if (!range) return;
    const span = document.createElement("span");
    apply(span);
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

  function applySelectionSize(size: string) {
    if (disabled) return;
    editorRef.current?.focus();
    wrapSelection((span) => {
      span.style.fontSize = size;
    });
  }

  function selectedBlocks(range: Range): HTMLElement[] {
    const editor = editorRef.current;
    if (!editor) return [];
    const blocks = [...editor.querySelectorAll<HTMLElement>("p,div,h3,h4,li")].filter(
      (block) => range.intersectsNode(block)
    );
    if (blocks.length > 0) return blocks;
    const fallback = closestBlock(range.commonAncestorContainer, editor);
    return fallback ? [fallback] : [];
  }

  function lineIndexAt(block: HTMLElement, node: Node, offset: number) {
    const range = lineBounds(block, node, offset);
    let index = 0;
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_ALL);
    let current: Node | null = walker.nextNode();
    while (current) {
      if (current.nodeName === "BR") {
        const marker = document.createRange();
        marker.setStartBefore(current);
        marker.collapse(true);
        if (range.compareBoundaryPoints(Range.START_TO_START, marker) > 0) {
          index += 1;
        }
      }
      current = walker.nextNode();
    }
    return index;
  }

  function splitBlockIntoLines(block: HTMLElement): HTMLParagraphElement[] {
    if (!block.querySelector("br")) {
      return [block as HTMLParagraphElement];
    }
    const groups: Node[][] = [[]];
    [...block.childNodes].forEach((node) => {
      if (node.nodeName === "BR") groups.push([]);
      else groups[groups.length - 1]?.push(node);
    });
    const paragraphs = groups
      .filter((nodes) => nodes.some((node) => node.textContent?.trim()))
      .map((nodes) => {
        const p = document.createElement("p");
        if (block.style.textAlign) p.style.textAlign = block.style.textAlign;
        nodes.forEach((node) => p.appendChild(node));
        return p;
      });
    block.replaceWith(...paragraphs);
    return paragraphs;
  }

  function applyAlign(align: TextAlign) {
    if (disabled) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const range = workingRange() ?? currentLineRange();
    if (!range) return;

    const blocks = selectedBlocks(range);
    const touched: HTMLElement[] = [];
    if (blocks.length === 0) {
      touched.push(wrapRangeInParagraph(range, align));
    } else {
      for (const block of blocks) {
        const blockRange = document.createRange();
        blockRange.selectNodeContents(block);
        const coversWholeBlock =
          range.compareBoundaryPoints(Range.START_TO_START, blockRange) <= 0 &&
          range.compareBoundaryPoints(Range.END_TO_END, blockRange) >= 0;
        if (!block.querySelector("br") || coversWholeBlock) {
          block.style.textAlign = align;
          touched.push(block);
          continue;
        }
        const startIndex = lineIndexAt(
          block,
          range.startContainer,
          range.startOffset
        );
        const endIndex = block.contains(range.endContainer)
          ? lineIndexAt(block, range.endContainer, range.endOffset)
          : startIndex;
        const lines = splitBlockIntoLines(block);
        lines.forEach((line, index) => {
          if (index >= startIndex && index <= endIndex) {
            line.style.textAlign = align;
            touched.push(line);
          }
        });
      }
    }

    if (touched[0]) {
      const next = document.createRange();
      next.selectNodeContents(touched[0]);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(next);
      saveSelection();
    }
    emitFromEditor();
  }

  function applyFont(fontKey: KalvettuFontKey) {
    if (disabled) return;
    editorRef.current?.focus();
    const range = workingRange();
    if (!range) {
      if (selectionFormatOnly) return;
      onWholeFormat?.({ font: fontKey });
      return;
    }
    wrapSelection((span) => {
      span.style.fontFamily = resolveKalvettuFontFamily(fontKey);
    });
  }

  const hint = allowSelectionAlign
    ? "Select a line or heading, then use Bold, Italic, Size, Align, or Font. Headings can be centred on their own."
    : allowSelectionSize
      ? "Select a line or words, then use Bold, Italic, Size, or Font."
      : "Select a line or words, then use Bold, Italic, or Font.";

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] text-stone-500">{hint}</p>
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
        {allowSelectionAlign
          ? (
              [
                ["Left", "left"],
                ["Center", "center"],
                ["Right", "right"],
              ] as const
            ).map(([label, align]) => (
              <button
                key={align}
                type="button"
                disabled={disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyAlign(align)}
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
