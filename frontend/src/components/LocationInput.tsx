"use client";

import { useState } from "react";
import { FormInput } from "@/components/FormInput";
import { detectLocationLabel } from "@/lib/geolocation";

type LocationInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export function LocationInput({ value, onChange }: LocationInputProps) {
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);

  async function handleDetect() {
    setDetecting(true);
    setDetectError(null);
    try {
      const label = await detectLocationLabel();
      onChange(label);
    } catch (err) {
      setDetectError(
        err instanceof Error ? err.message : "Could not detect location"
      );
    } finally {
      setDetecting(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <FormInput
            label="Your location"
            name="location"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="e.g. London, UK"
          />
        </div>
        <button
          type="button"
          onClick={handleDetect}
          disabled={detecting}
          className="mb-0.5 shrink-0 rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-600 hover:bg-cream-50 disabled:opacity-50"
        >
          {detecting ? "Detecting…" : "Use my location"}
        </button>
      </div>
      <p className="mt-1 text-xs text-stone-500">
        Where you are writing from — helps family see who contributed from overseas.
      </p>
      {detectError && (
        <p className="mt-1 text-xs text-red-600">{detectError}</p>
      )}
    </div>
  );
}
