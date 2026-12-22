"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { api } from "@/lib/api";
import {
  countTributeAv,
  countTributeImages,
  MAX_TRIBUTE_AV,
  MAX_TRIBUTE_IMAGES,
  persistTributeHtml,
  sanitizeTributeHtml,
  stripHtml,
  stripInvisibleTextColors,
  toEditorHtml,
} from "@/lib/tribute-html";
import {
  TamilKeyboard,
  TamilTypingControls,
  type TamilTypingMode,
} from "@/components/TamilKeyboard";
import { transliterateTanglishToTamil } from "@/lib/tamil-transliterate";
import {
  KALVETTU_FONT_OPTIONS,
  type KalvettuFontKey,
} from "@/lib/kalvettu-book-config";

export type RichTextEditorHandle = {
  appendHtml: (html: string) => void;
  setHtml: (html: string) => void;
};

type RichTextEditorProps = {
  memorialId: string;
  onChange: (html: string) => void;
  initialHtml?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  /** Optional imperative handle for attaching recorded media HTML. */
  editorApiRef?: MutableRefObject<RichTextEditorHandle | null>;
  /** Remembrance memorials allow written tributes only. */
  allowImages?: boolean;
  /** Biography editing does not attach voice/video. */
  allowAv?: boolean;
  maxImages?: number;
  uploadImage?: (
    file: File
  ) => Promise<{ fileKey: string; imageUrl: string }>;
};

function fileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "jpg";
}

type FormatCommand =
  | "bold"
  | "italic"
  | "underline"
  | "insertUnorderedList"
  | "insertOrderedList"
  | "justifyLeft"
  | "justifyCenter"
  | "justifyRight"
  | "removeFormat";

const FONT_SIZES = [
  { label: "Small", css: "0.85em" },
  { label: "Normal", css: "1em" },
  { label: "Medium", css: "1.2em" },
  { label: "Large", css: "1.45em" },
  { label: "Heading", css: "1.75em" },
] as const;

const TEXT_COLORS = [
  { value: "#44403c", label: "Stone" },
  { value: "#1c1917", label: "Black" },
  { value: "#7f1d1d", label: "Maroon" },
  { value: "#9a3412", label: "Brown" },
  { value: "#1e3a5f", label: "Navy" },
  { value: "#166534", label: "Green" },
] as const;

export function RichTextEditor({
  memorialId,
  onChange,
  initialHtml = "",
  label = "Your memory",
  placeholder = "Share a story, blessing, or message…",
  required,
  editorApiRef,
  allowImages = true,
  allowAv = true,
  maxImages = MAX_TRIBUTE_IMAGES,
  uploadImage,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const urlToKeyRef = useRef<Map<string, string>>(new Map());
  const savedRangeRef = useRef<Range | null>(null);
  const initializedRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(
    !stripHtml(initialHtml) && countTributeAv(initialHtml) === 0
  );
  const [imageCount, setImageCount] = useState(() => countTributeImages(initialHtml));
  const [avCount, setAvCount] = useState(() => countTributeAv(initialHtml));
  const [tamilMode, setTamilMode] = useState<TamilTypingMode>("off");
  const [textColor, setTextColor] = useState("#44403c");

  useEffect(() => {
    if (initializedRef.current || !editorRef.current) return;
    if (initialHtml) {
      const cleaned = sanitizeTributeHtml(toEditorHtml(initialHtml));
      editorRef.current.innerHTML = cleaned;
      setIsEmpty(stripHtml(cleaned).length === 0 && countTributeAv(cleaned) === 0);
      setImageCount(countTributeImages(cleaned));
      setAvCount(countTributeAv(cleaned));
    }
    initializedRef.current = true;
  }, [initialHtml]);

  const syncValue = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = persistTributeHtml(
      stripInvisibleTextColors(el.innerHTML),
      urlToKeyRef.current
    );
    const images = countTributeImages(el.innerHTML);
    const av = countTributeAv(el.innerHTML);
    setIsEmpty(stripHtml(html).length === 0 && av === 0);
    setImageCount(images);
    setAvCount(av);
    onChange(html);
  }, [onChange]);

  useEffect(() => {
    if (!editorApiRef) return;
    editorApiRef.current = {
      appendHtml: (html: string) => {
        const el = editorRef.current;
        if (!el) return;
        if (countTributeAv(el.innerHTML) >= MAX_TRIBUTE_AV) {
          setUploadError(
            `You can add up to ${MAX_TRIBUTE_AV} voice or video recordings per memory.`
          );
          return;
        }
        el.insertAdjacentHTML("beforeend", html);
        syncValue();
      },
      setHtml: (html: string) => {
        const el = editorRef.current;
        if (!el) return;
        el.innerHTML = html;
        syncValue();
      },
    };
    return () => {
      editorApiRef.current = null;
    };
  }, [editorApiRef, syncValue]);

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
    if (!range || !sel) return false;
    editorRef.current?.focus();
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  }

  function applyFormat(command: FormatCommand, value?: string) {
    restoreSelection();
    editorRef.current?.focus();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(command, false, value);
    saveSelection();
    syncValue();
  }

  function applyInlineStyle(
    cssProp: "fontSize" | "fontFamily",
    cssVal: string,
    missingSelectionMessage: string
  ) {
    restoreSelection();
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setUploadError(missingSelectionMessage);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) return;
    const span = document.createElement("span");
    span.style[cssProp] = cssVal;
    try {
      span.appendChild(range.extractContents());
      range.insertNode(span);
      const next = document.createRange();
      next.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(next);
      setUploadError(null);
      saveSelection();
      syncValue();
    } catch {
      setUploadError("Could not change formatting for that selection.");
    }
  }

  function applyFontSize(cssSize: string) {
    applyInlineStyle(
      "fontSize",
      cssSize,
      "Select some text first, then choose a size."
    );
  }

  function applyFontFamily(fontKey: KalvettuFontKey) {
    const option = KALVETTU_FONT_OPTIONS.find((item) => item.value === fontKey);
    if (!option) return;
    applyInlineStyle(
      "fontFamily",
      option.css,
      "Select some text first, then choose a font."
    );
  }

  function applyTextColor(color: string) {
    setTextColor(color);
    restoreSelection();
    editorRef.current?.focus();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("foreColor", false, color);
    saveSelection();
    syncValue();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    editorRef.current?.focus();
    if (html) {
      const cleaned = sanitizeTributeHtml(html);
      document.execCommand("insertHTML", false, cleaned);
    } else if (text) {
      document.execCommand("insertText", false, text);
    }
    syncValue();
  }

  function insertTamilText(text: string) {
    editorRef.current?.focus();
    document.execCommand("insertText", false, text);
    syncValue();
  }

  function deleteTamilChar() {
    editorRef.current?.focus();
    document.execCommand("delete", false);
    syncValue();
  }

  /** Tanglish: when a word is finished (space/punctuation), convert it. */
  function convertWordBeforeCaret() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return;
    const node = sel.anchorNode;
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    if (!editorRef.current?.contains(node)) return;
    const text = node.textContent ?? "";
    const before = text.slice(0, sel.anchorOffset);
    const match = before.match(/([A-Za-z]+)([ \u00A0,.!?;:])$/);
    if (!match) return;
    const tamil = transliterateTanglishToTamil(match[1]);
    if (tamil === match[1]) return;
    const range = document.createRange();
    range.setStart(node, sel.anchorOffset - match[1].length - 1);
    range.setEnd(node, sel.anchorOffset - 1);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("insertText", false, tamil);
    // Caret lands before the separator — step over it.
    window.getSelection()?.modify("move", "forward", "character");
  }

  function handleEditorInput() {
    if (tamilMode === "tanglish") convertWordBeforeCaret();
    syncValue();
  }

  function insertLink() {
    const url = window.prompt("Link URL (https://…)");
    if (!url) return;
    editorRef.current?.focus();
    document.execCommand("createLink", false, url);
    syncValue();
  }

  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const [selectedImgWidth, setSelectedImgWidth] = useState<number | null>(null);

  function selectImageElement(img: HTMLImageElement | null) {
    selectedImgRef.current = img;
    if (!img) {
      setSelectedImgWidth(null);
      return;
    }
    const pctMatch = /^(\d+(?:\.\d+)?)%$/.exec(img.style.width || "");
    if (pctMatch) {
      setSelectedImgWidth(Math.round(Number(pctMatch[1])));
    } else if (editorRef.current && editorRef.current.clientWidth > 0 && img.clientWidth > 0) {
      const pct = Math.round((img.clientWidth / editorRef.current.clientWidth) * 100);
      setSelectedImgWidth(Math.max(20, Math.min(100, pct)));
    } else {
      setSelectedImgWidth(100);
    }
  }

  function resizeSelectedImage(pct: number) {
    const img = selectedImgRef.current;
    if (!img) return;
    const clamped = Math.max(20, Math.min(100, Math.round(pct)));
    img.style.width = `${clamped}%`;
    img.style.maxWidth = "100%";
    img.style.height = "auto";
    setSelectedImgWidth(clamped);
    syncValue();
  }

  function removeSelectedImage() {
    const img = selectedImgRef.current;
    if (!img) return;
    img.remove();
    selectedImgRef.current = null;
    setSelectedImgWidth(null);
    syncValue();
  }

  function handleEditorClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target instanceof HTMLImageElement) {
      selectImageElement(e.target);
    } else if (selectedImgRef.current) {
      selectImageElement(null);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    const remaining = maxImages - imageCount;
    if (remaining <= 0) {
      setUploadError(`You can add up to ${maxImages} images.`);
      e.target.value = "";
      return;
    }

    const batch = picked.slice(0, remaining);
    const trimmedCount = picked.length - batch.length;

    setUploading(true);
    setUploadError(
      trimmedCount > 0
        ? `Only ${remaining} more image(s) can be added (max ${maxImages}).`
        : null
    );
    try {
      for (const file of batch) {
        const contentType = (file.type || "").split(";")[0].trim() || "image/jpeg";
        let fileKey: string;
        let imageUrl: string;
        if (uploadImage) {
          ({ fileKey, imageUrl } = await uploadImage(file));
        } else {
          const presign = await api.tributes.presignImage(memorialId, {
            contentType,
            fileSize: file.size,
            fileExtension: fileExtension(file.name),
          });
          fileKey = presign.fileKey;
          const uploadRes = await fetch(presign.uploadUrl, {
            method: "PUT",
            body: file,
            headers: { "Content-Type": contentType },
          });
          if (!uploadRes.ok) throw new Error("Image upload failed");
          ({ imageUrl } = await api.tributes.confirmImage(memorialId, fileKey));
        }
        urlToKeyRef.current.set(imageUrl, fileKey);

        editorRef.current?.focus();
        document.execCommand("insertImage", false, imageUrl);
        syncValue();
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not upload image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </label>

      <div className="overflow-hidden rounded-lg border border-stone-300 bg-white focus-within:border-maroon-400 focus-within:ring-1 focus-within:ring-maroon-400">
        <div
          className="flex flex-wrap items-center gap-1 border-b border-stone-200 bg-cream-50 px-2 py-1.5"
          role="toolbar"
          aria-label="Formatting"
        >
          <ToolbarButton label="Bold" onClick={() => applyFormat("bold")}>
            <strong>B</strong>
          </ToolbarButton>
          <ToolbarButton label="Italic" onClick={() => applyFormat("italic")}>
            <em>I</em>
          </ToolbarButton>
          <ToolbarButton label="Underline" onClick={() => applyFormat("underline")}>
            <span className="underline">U</span>
          </ToolbarButton>
          <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
          <select
            aria-label="Font"
            title="Font for selected text"
            defaultValue=""
            onMouseDown={saveSelection}
            onChange={(e) => {
              const fontKey = e.target.value as KalvettuFontKey | "";
              e.target.value = "";
              if (!fontKey) return;
              applyFontFamily(fontKey);
            }}
            className="h-7 max-w-[9.5rem] rounded border border-stone-300 bg-white px-1 text-xs text-stone-700"
          >
            <option value="">Font…</option>
            {(["Default", "Tamil", "English"] as const).map((group) => (
              <optgroup key={group} label={group}>
                {KALVETTU_FONT_OPTIONS.filter((item) => item.group === group).map(
                  (item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  )
                )}
              </optgroup>
            ))}
          </select>
          <select
            aria-label="Font size"
            title="Font size for selected text"
            defaultValue=""
            onMouseDown={saveSelection}
            onChange={(e) => {
              const css = e.target.value;
              e.target.value = "";
              if (!css) return;
              applyFontSize(css);
            }}
            className="h-7 max-w-[6.5rem] rounded border border-stone-300 bg-white px-1 text-xs text-stone-700"
          >
            <option value="">Size…</option>
            {FONT_SIZES.map((s) => (
              <option key={s.css} value={s.css}>
                {s.label}
              </option>
            ))}
          </select>
          <label
            className="inline-flex h-7 items-center gap-1 rounded border border-stone-300 bg-white px-1.5"
            title="Text colour"
          >
            <span className="text-[11px] text-stone-600">Color</span>
            <input
              type="color"
              value={textColor}
              onMouseDown={saveSelection}
              onChange={(e) => applyTextColor(e.target.value)}
              className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>
          <div className="flex items-center gap-0.5">
            {TEXT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.label}
                aria-label={`Colour ${c.label}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTextColor(c.value)}
                className="h-5 w-5 rounded-full border border-stone-300"
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
          <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
          <ToolbarButton
            label="Align left"
            onClick={() => applyFormat("justifyLeft")}
          >
            Left
          </ToolbarButton>
          <ToolbarButton
            label="Align center"
            onClick={() => applyFormat("justifyCenter")}
          >
            Center
          </ToolbarButton>
          <ToolbarButton
            label="Align right"
            onClick={() => applyFormat("justifyRight")}
          >
            Right
          </ToolbarButton>
          <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
          <ToolbarButton
            label="Bullet list"
            onClick={() => applyFormat("insertUnorderedList")}
          >
            •≡
          </ToolbarButton>
          <ToolbarButton
            label="Numbered list"
            onClick={() => applyFormat("insertOrderedList")}
          >
            1.
          </ToolbarButton>
          <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
          <ToolbarButton label="Insert link" onClick={insertLink}>
            🔗
          </ToolbarButton>
          {allowImages && (
          <label
            title={`Insert image (max ${maxImages})`}
            className={`rounded px-2 py-1 text-sm text-stone-600 hover:bg-white ${
              imageCount >= maxImages
                ? "cursor-not-allowed opacity-40"
                : "cursor-pointer"
            }`}
          >
            {uploading ? "…" : "🖼"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              disabled={uploading || imageCount >= maxImages}
              onChange={handleImageUpload}
            />
          </label>
          )}
          <ToolbarButton
            label="Clear formatting"
            onClick={() => applyFormat("removeFormat")}
          >
            Tx
          </ToolbarButton>
        </div>

        {selectedImgWidth !== null && (
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 bg-maroon-50/60 px-2.5 py-1.5 text-xs text-maroon-900">
            <span className="font-medium">Image size:</span>
            {[30, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => resizeSelectedImage(pct)}
                className={`rounded border px-2 py-0.5 ${
                  selectedImgWidth === pct
                    ? "border-maroon-700 bg-maroon-700 text-white"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                {pct}%
              </button>
            ))}
            <input
              type="range"
              min={20}
              max={100}
              value={selectedImgWidth}
              onChange={(e) => resizeSelectedImage(Number(e.target.value))}
              aria-label="Image width percentage"
              className="w-24 accent-maroon-700"
            />
            <span className="w-9 text-right text-stone-600">{selectedImgWidth}%</span>
            <button
              type="button"
              onClick={removeSelectedImage}
              className="ml-auto rounded border border-red-200 bg-white px-2 py-0.5 text-red-700 hover:bg-red-50"
            >
              Remove
            </button>
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-required={required}
          data-placeholder={placeholder}
          className="rich-text-editor min-h-[180px] px-3 py-3 text-sm leading-relaxed text-stone-700 outline-none"
          onClick={handleEditorClick}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onInput={handleEditorInput}
          onPaste={handlePaste}
          onBlur={() => {
            saveSelection();
            syncValue();
          }}
          suppressContentEditableWarning
        />
      </div>

      <div className="mt-1.5">
        <TamilTypingControls mode={tamilMode} onModeChange={setTamilMode} />
        {tamilMode === "keyboard" && (
          <div className="mt-1.5">
            <TamilKeyboard onInsert={insertTamilText} onBackspace={deleteTamilChar} />
          </div>
        )}
      </div>

      <p className="mt-1 text-xs text-stone-500">
        Select text to change font, size, or colour. Pasted white text is cleaned
        automatically. Tamil typing is below.
        {allowImages
          ? ` Up to ${maxImages} images${
              imageCount > 0 ? ` · ${imageCount} used` : ""
            }${
              allowAv
                ? ` · up to ${MAX_TRIBUTE_AV} voice/video clips${
                    avCount > 0 ? ` · ${avCount} used` : ""
                  }`
                : ""
            }`
          : " Written tributes only on this memorial."}
      </p>
      {uploadError && <p className="mt-1 text-xs text-red-600">{uploadError}</p>}
      {required && isEmpty && (
        <p className="mt-1 text-xs text-stone-400">Required</p>
      )}
    </div>
  );
}

function ToolbarButton({
  label,
  onClick,
  children,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="rounded px-2 py-1 text-sm text-stone-600 hover:bg-white"
    >
      {children}
    </button>
  );
}