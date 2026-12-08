"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import type { FamilyMember } from "@/lib/types";

type Props = {
  memorialId: string;
  person: FamilyMember;
  onSaved: (sortOrder: number) => void;
  /** Overrides the default memorial-sibling placement hint. */
  hint?: string;
};

export function FamilyMemberBirthOrderControl({
  memorialId,
  person,
  onSaved,
  hint,
}: Props) {
  const [value, setValue] = useState(
    person.sortOrder != null ? String(person.sortOrder) : "1"
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(person.sortOrder != null ? String(person.sortOrder) : "1");
    setSaved(false);
  }, [person.personId, person.sortOrder]);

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
      await api.people.update(memorialId, person.personId, {
        sortOrder: order,
      });
      setSaved(true);
      onSaved(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-lg border border-slate-200 bg-slate-50/80 p-3"
    >
      <p className="text-sm font-medium text-slate-800">Birth order</p>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <div className="min-w-[8rem] flex-1">
          <FormInput
            label="Order in family (1 = eldest)"
            name="member_birth_order"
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
        {hint ??
          "Lower than the memorial person's order → left of memorial. Higher → right."}
      </p>
      {saved && (
        <p className="mt-2 text-sm text-green-700">Birth order saved.</p>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
}
