"use client";

import { BiographyBody } from "@/components/BiographyBody";
import { RichTextEditor } from "@/components/RichTextEditor";
import { uploadBiographyImage } from "@/lib/biography-upload";
import { AdminEnglishTranslationField } from "@/components/AdminEnglishTranslationField";
import { memorialBiographyScope } from "@/lib/translation-scope";
import { biographyPlainText, MAX_BIOGRAPHY_IMAGES } from "@/lib/tribute-html";

export function BiographyEditorPanel({
  memorialId,
  editorKey,
  biography,
  biographyHtml,
  setBiographyHtml,
  editing,
  saving,
  hasBiography,
  helpText,
  onSave,
  onCancel,
}: {
  memorialId: string;
  editorKey: string;
  biography: string;
  biographyHtml: string;
  setBiographyHtml: (html: string) => void;
  editing: boolean;
  saving: boolean;
  hasBiography: boolean;
  helpText: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  const biographyPlain = biographyPlainText(biographyHtml || biography);
  const biographyScope = memorialBiographyScope(memorialId);
  const englishField = (
    <AdminEnglishTranslationField
      memorialId={memorialId}
      scope={biographyScope}
      sourceText={biographyPlain}
      rows={6}
      helpText="Saved English is shown when visitors tap Translate to English on the biography. Update when biography text changes."
    />
  );

  if (!editing) {
    return (
      <div className="mt-5 space-y-5">
        <BiographyBody content={biography} translateCacheScope={biographyScope} />
        {englishField}
      </div>
    );
  }

  return (
    <form
      className="mt-5 space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <p className="text-sm text-stone-600">{helpText}</p>
      <RichTextEditor
        key={editorKey}
        memorialId={memorialId}
        label="Biography"
        placeholder="Write the biography. Use fonts, colour, images, and Tamil typing."
        initialHtml={biographyHtml}
        onChange={setBiographyHtml}
        allowAv={false}
        maxImages={MAX_BIOGRAPHY_IMAGES}
        uploadImage={(file) => uploadBiographyImage(memorialId, file)}
      />
      {englishField}
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {saving ? "Saving…" : hasBiography ? "Save changes" : "Add biography"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 sm:w-auto sm:py-2"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
