"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { resolveMemorialSiblingOrder } from "@/lib/family-sibling-order";
import type { Memorial } from "@/lib/types";

type Props = {
  memorialId: string;
  memorial: Memorial;
  onSaved: (updated: Memorial) => void;
};

export function MemorialSiblingOrderControl({
  memorialId,
  memorial,
  onSaved,
}: Props) {
  const [value, setValue] = useState(
    String(resolveMemorialSiblingOrder(memorial))
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(String(resolveMemorialSiblingOrder(memorial)));
    setSaved(false);
  }, [memorial.memorialId, memorial.siblingOrder]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const order = Number(value);
    if (!Number.isFinite(order) || order < 1) {
      setError("Enter a birth order of 1 or higher (1 = eldest).");
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await api.memorials.update(memorialId, {
        siblingOrder: order,
      });
      setSaved(true);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-lg border border-maroon-200 bg-maroon-50/40 p-3"
    >
      <p className="text-sm font-medium text-maroon-800">Birth order</p>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <div className="min-w-[8rem] flex-1">
          <FormInput
            label="Order in family (1 = eldest)"
            name="memorial_sibling_order"
            type="number"
            min={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save order"}
        </button>
      </div>
      <p className="mt-1 text-xs text-stone-500">
        Sets where {(memorial.fullName?.trim() || "memorial person").split(" ")[0]} sits among siblings. Siblings
        with a lower number appear to the left; higher numbers to the right.
      </p>
      {saved && (
        <p className="mt-2 text-sm text-green-700">Birth order saved.</p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
}
