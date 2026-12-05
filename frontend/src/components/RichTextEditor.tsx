"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  countTributeImages,
  MAX_TRIBUTE_IMAGES,
  persistTributeHtml,
  stripHtml,
} from "@/lib/tribute-html";
import {
  TamilKeyboard,
  TamilTypingControls,
  type TamilTypingMode,
} from "@/components/TamilKeyboard";
import { transliterateTanglishToTamil } from "@/lib/tamil-transliterate";

type RichTextEditorProps = {
  memorialId: string;
  onChange: (html: string) => void;
  initialHtml?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
};

function fileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "jpg";
}

type FormatCommand = "bold" | "italic" | "underline" | "insertUnorderedList" | "insertOrderedList";

export function RichTextEditor({
  memorialId,
  onChange,
  initialHtml = "",
  label = "Your memory",
  placeholder = "Share a story, blessing, or message…",
  required,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const urlToKeyRef = useRef<Map<string, string>>(new Map());
  const initializedRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(!stripHtml(initialHtml));
  const [imageCount, setImageCount] = useState(() => countTributeImages(initialHtml));
  const [tamilMode, setTamilMode] = useState<TamilTypingMode>("off");

  useEffect(() => {
    if (initializedRef.current || !editorRef.current) return;
    if (initialHtml) {
      editorRef.current.innerHTML = initialHtml;
      setIsEmpty(stripHtml(initialHtml).length === 0);
      setImageCount(countTributeImages(initialHtml));
    }
    initializedRef.current = true;
  }, [initialHtml]);

  const syncValue = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = persistTributeHtml(el.innerHTML, urlToKeyRef.current);
    setIsEmpty(stripHtml(html).length === 0);
    setImageCount(countTributeImages(el.innerHTML));
    onChange(html);
  }, [onChange]);

  function applyFormat(command: FormatCommand) {
    editorRef.current?.focus();
    document.execCommand(command, false);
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

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (imageCount >= MAX_TRIBUTE_IMAGES) {
      setUploadError(`You can add up to ${MAX_TRIBUTE_IMAGES} images per memory.`);
      e.target.value = "";
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const { fileKey, uploadUrl } = await api.tributes.presignImage(memorialId, {
        contentType: file.type,
        fileSize: file.size,
        fileExtension: fileExtension(file.name),
      });

      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!uploadRes.ok) throw new Error("Image upload failed");

      const { imageUrl } = await api.tributes.confirmImage(memorialId, fileKey);
      urlToKeyRef.current.set(imageUrl, fileKey);

      editorRef.current?.focus();
      document.execCommand("insertImage", false, imageUrl);
      syncValue();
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
          className="flex flex-wrap gap-1 border-b border-stone-200 bg-cream-50 px-2 py-1.5"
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
          <label
            title={`Insert image (max ${MAX_TRIBUTE_IMAGES})`}
            className={`rounded px-2 py-1 text-sm text-stone-600 hover:bg-white ${
              imageCount >= MAX_TRIBUTE_IMAGES
                ? "cursor-not-allowed opacity-40"
                : "cursor-pointer"
            }`}
          >
            {uploading ? "…" : "🖼"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={uploading || imageCount >= MAX_TRIBUTE_IMAGES}
              onChange={handleImageUpload}
            />
          </label>
        </div>

        <div
          ref={editorRef}
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-required={required}
          data-placeholder={placeholder}
          className="rich-text-editor min-h-[180px] px-3 py-3 text-sm leading-relaxed text-stone-700 outline-none"
          onInput={handleEditorInput}
          onBlur={syncValue}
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
        Up to {MAX_TRIBUTE_IMAGES} images per memory
        {imageCount > 0 ? ` · ${imageCount} of ${MAX_TRIBUTE_IMAGES} used` : ""}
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