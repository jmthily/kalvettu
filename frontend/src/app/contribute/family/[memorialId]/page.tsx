"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { clearAuth, isAuthenticated } from "@/lib/auth";
import { FormInput } from "@/components/FormInput";
import type { FamilyMember } from "@/lib/types";

export default function FamilyEditorContributePage() {
  const { memorialId } = useParams<{ memorialId: string }>();
  const [memorialName, setMemorialName] = useState("");
  const [people, setPeople] = useState<FamilyMember[]>([]);
  const [editableIds, setEditableIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    relationshipLabel: "",
    gender: "" as "" | "male" | "female" | "other",
    dateOfBirth: "",
    isLiving: true,
    email: "",
  });

  const load = useCallback(async () => {
    if (!isAuthenticated()) {
      setError("Open your invitation link again to continue editing.");
      return;
    }
    try {
      const ctx = await api.people.editorContext(memorialId);
      setMemorialName(ctx.memorial.fullName);
      setPeople(ctx.people);
      setEditableIds(ctx.editablePersonIds);
      setSelectedId((prev) =>
        prev && ctx.editablePersonIds.includes(prev)
          ? prev
          : ctx.editablePersonIds[0] ?? null
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load your edit access. Try the invite link again."
      );
    }
  }, [memorialId]);

  useEffect(() => {
    void load();
  }, [load]);

  const editablePeople = useMemo(
    () => people.filter((p) => editableIds.includes(p.personId)),
    [people, editableIds]
  );

  const selected = editablePeople.find((p) => p.personId === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    setForm({
      fullName: selected.fullName,
      relationshipLabel: selected.relationship,
      gender: selected.gender ?? "",
      dateOfBirth: selected.dateOfBirth ?? "",
      isLiving: selected.isLiving,
      email: selected.email ?? "",
    });
  }, [selected]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await api.people.update(memorialId, selected.personId, {
        fullName: form.fullName.trim(),
        relationshipLabel: form.relationshipLabel.trim(),
        gender: form.gender || undefined,
        dateOfBirth: form.dateOfBirth || undefined,
        isLiving: form.isLiving,
        email: form.email.trim() || undefined,
      });
      setMessage("Saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="font-serif text-2xl font-bold text-maroon-800">
          Kalvettu
        </Link>
        <button
          type="button"
          onClick={() => {
            clearAuth();
            window.location.href = "/";
          }}
          className="text-sm text-stone-500 underline"
        >
          Sign out
        </button>
      </div>

      <h1 className="mt-8 font-serif text-2xl text-maroon-800">
        Update family details
      </h1>
      <p className="mt-1 text-stone-600">
        Memorial for <strong>{memorialName || "…"}</strong>
      </p>
      <p className="mt-1 text-sm text-stone-500">
        You can only edit the people you were invited to update.
      </p>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

      {editablePeople.length === 0 && !error ? (
        <p className="mt-6 text-sm text-stone-500">Loading…</p>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-[12rem_1fr]">
          <ul className="space-y-1">
            {editablePeople.map((person) => (
              <li key={person.personId}>
                <button
                  type="button"
                  onClick={() => setSelectedId(person.personId)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    selectedId === person.personId
                      ? "bg-maroon-700 text-white"
                      : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  {person.fullName}
                  <span className="mt-0.5 block text-xs opacity-80">
                    {person.relationship}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <form
              onSubmit={handleSave}
              className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <h2 className="font-serif text-lg text-maroon-800">
                {selected.fullName}
              </h2>
              <FormInput
                label="Full name"
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                required
              />
              <FormInput
                label="Relationship label"
                value={form.relationshipLabel}
                onChange={(e) =>
                  setForm((f) => ({ ...f, relationshipLabel: e.target.value }))
                }
                required
              />
              <label className="block text-sm text-stone-700">
                Gender
                <select
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
                  value={form.gender}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      gender: e.target.value as typeof form.gender,
                    }))
                  }
                >
                  <option value="">—</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <FormInput
                label="Date of birth"
                type="date"
                value={form.dateOfBirth}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dateOfBirth: e.target.value }))
                }
              />
              <FormInput
                label="Email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
              <label className="flex items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={form.isLiving}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, isLiving: e.target.checked }))
                  }
                />
                Living
              </label>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
