"use client";

/**
 * On-screen Tamil keyboard. Buttons use onMouseDown preventDefault so the
 * field being typed into keeps its caret/selection.
 */

export const TAMIL_VOWELS = [
  "அ", "ஆ", "இ", "ஈ", "உ", "ஊ", "எ", "ஏ", "ஐ", "ஒ", "ஓ", "ஔ",
];

export const TAMIL_CONSONANTS = [
  "க", "ங", "ச", "ஞ", "ட", "ண", "த", "ந", "ப", "ம",
  "ய", "ர", "ல", "வ", "ழ", "ள", "ற", "ன", "ஜ", "ஷ", "ஸ", "ஹ",
];

/** Vowel signs + pulli, applied to the consonant before the caret. */
export const TAMIL_SIGNS = [
  "ா", "ி", "ீ", "ு", "ூ", "ெ", "ே", "ை", "ொ", "ோ", "ௌ", "்",
];

type TamilKeyboardProps = {
  onInsert: (text: string) => void;
  onBackspace: () => void;
};

function KeyRow({
  keys,
  onInsert,
}: {
  keys: string[];
  onInsert: (text: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(k)}
          className="min-w-8 rounded border border-stone-200 bg-white px-1.5 py-1 text-sm text-stone-800 hover:border-maroon-300 hover:bg-maroon-50"
        >
          {k}
        </button>
      ))}
    </div>
  );
}

export function TamilKeyboard({ onInsert, onBackspace }: TamilKeyboardProps) {
  return (
    <div className="space-y-1.5 rounded-lg border border-stone-200 bg-cream-50/70 p-2">
      <KeyRow keys={TAMIL_VOWELS} onInsert={onInsert} />
      <KeyRow keys={TAMIL_CONSONANTS} onInsert={onInsert} />
      <div className="flex flex-wrap items-start gap-2">
        <KeyRow keys={TAMIL_SIGNS} onInsert={onInsert} />
      </div>
      <div className="flex gap-1">
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(" ")}
          className="rounded border border-stone-200 bg-white px-6 py-1 text-sm text-stone-600 hover:bg-maroon-50"
        >
          Space
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onBackspace}
          className="rounded border border-stone-200 bg-white px-3 py-1 text-sm text-stone-600 hover:bg-maroon-50"
          aria-label="Delete previous character"
        >
          ⌫ Delete
        </button>
      </div>
      <p className="text-[11px] leading-snug text-stone-500">
        Pick a consonant, then a vowel sign (ா ி ீ …) or ். Example: க + ா = கா,
        க + ் = க்.
      </p>
    </div>
  );
}

export type TamilTypingMode = "off" | "tanglish" | "keyboard";

/** Toggle + mode switch shown under Tamil-capable text fields. */
export function TamilTypingControls({
  mode,
  onModeChange,
}: {
  mode: TamilTypingMode;
  onModeChange: (mode: TamilTypingMode) => void;
}) {
  if (mode === "off") {
    return (
      <div className="text-right">
        <button
          type="button"
          onClick={() => onModeChange("tanglish")}
          className="text-xs font-medium text-maroon-700 hover:underline"
        >
          தமிழ் Type in Tamil
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-maroon-800">தமிழ் typing:</span>
        <button
          type="button"
          onClick={() => onModeChange("tanglish")}
          className={
            mode === "tanglish"
              ? "rounded-full bg-maroon-700 px-2.5 py-0.5 text-xs text-white"
              : "rounded-full border border-stone-300 px-2.5 py-0.5 text-xs text-stone-600"
          }
        >
          Tanglish
        </button>
        <button
          type="button"
          onClick={() => onModeChange("keyboard")}
          className={
            mode === "keyboard"
              ? "rounded-full bg-maroon-700 px-2.5 py-0.5 text-xs text-white"
              : "rounded-full border border-stone-300 px-2.5 py-0.5 text-xs text-stone-600"
          }
        >
          ⌨ Keyboard
        </button>
        <button
          type="button"
          onClick={() => onModeChange("off")}
          className="px-1 text-xs text-stone-500 hover:underline"
        >
          Off
        </button>
      </div>
      {mode === "tanglish" && (
        <p className="text-[11px] leading-snug text-stone-500">
          Type as it sounds: amma → அம்மா, appa → அப்பா, vanakkam → வணக்கம்,
          paatti → பாட்டி. Long vowels: aa, ii, uu, ee, oo.
        </p>
      )}
    </div>
  );
}
