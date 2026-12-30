"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  rememberMediaEmail,
  rememberedMediaEmail,
} from "@/lib/media-access";
import type { FamilyMember, MediaItem, MediaVisitorType } from "@/lib/types";
import { SearchableSelect } from "@/components/SearchableSelect";

export function MediaAccessGate({
  memorialId,
  family,
  onGranted,
}: {
  memorialId: string;
  family: FamilyMember[];
  onGranted: (items: MediaItem[]) => void;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [visitorType, setVisitorType] = useState<MediaVisitorType>("family");
  const [linkedPersonId, setLinkedPersonId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEmail(rememberedMediaEmail(memorialId));
  }, [memorialId]);

  async function requestPermission(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Enter your email to request permission.");
      return;
    }
    if (visitorType === "friend" && !linkedPersonId) {
      setError("Choose which family-tree person you are linked to.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api.media.requestAccess(memorialId, {
        email: trimmed,
        name: name.trim() || undefined,
        visitorType,
        linkedPersonId:
          visitorType === "friend" ? linkedPersonId : linkedPersonId || undefined,
      });
      rememberMediaEmail(memorialId, trimmed);
      setMessage(result.message);
      if (result.status === "approved" || result.status === "public") {
        const items =
          result.items ??
          (result.accessToken
            ? await api.media.listPublic(memorialId, result.accessToken)
            : null);
        if (items) onGranted(items);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request permission");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={requestPermission}
      className="space-y-3 rounded-xl border border-gold-200 bg-cream-50 p-4 shadow-sm sm:p-5"
    >
      <p className="font-serif text-lg text-maroon-800">Media is private</p>
      <p className="text-sm text-stone-600">
        Photos, videos, and recordings are shared only after the family grants
        permission. Enter your email, then click Request permission. After you
        are confirmed, click Check again and view photos. Viewing is allowed;
        downloading is not.
      </p>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["family", "I am a family member"],
            ["friend", "I am a friend"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setVisitorType(value)}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              visitorType === value
                ? "bg-maroon-700 text-white"
                : "border border-stone-300 bg-white text-stone-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="block text-sm text-stone-700">
        Email
        <input
          type="email"
          required
          autoComplete="email"
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>

      <label className="block text-sm text-stone-700">
        Name (optional)
        <input
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      {visitorType === "friend" && (
        <div className="block text-sm text-stone-700">
          <label htmlFor="linked-family-person" className="block">
            Linked family-tree person
          </label>
          <div className="mt-1">
            <SearchableSelect
              id="linked-family-person"
              required
              value={linkedPersonId}
              onChange={setLinkedPersonId}
              searchPlaceholder="Search family members…"
              emptyOption={{ value: "", label: "Choose a family member" }}
              selectClassName="w-full rounded-lg border border-stone-300 px-3 py-2"
              options={family.map((person) => ({
                value: person.personId,
                label: person.relationship
                  ? `${person.fullName} — ${person.relationship}`
                  : person.fullName,
              }))}
            />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-green-700">{message}</p>}

      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
      >
        {busy
          ? "Checking…"
          : message
            ? "Check again and view photos"
            : "Request permission"}
      </button>
    </form>
  );
}
