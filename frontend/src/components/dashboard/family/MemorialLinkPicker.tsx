"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { MemorialNameMatch } from "@/lib/types";

export function MemorialLinkPicker({
  memorialId,
  fullName,
  isLiving,
  linkedMemorialId,
  linkedMemorialSlug,
  onChange,
}: {
  memorialId: string;
  fullName: string;
  isLiving: boolean;
  linkedMemorialId?: string | null;
  linkedMemorialSlug?: string | null;
  onChange: (link: {
    linkedMemorialId: string | null;
    linkedMemorialSlug: string | null;
  }) => void;
}) {
  const [matches, setMatches] = useState<MemorialNameMatch[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isLiving || fullName.trim().length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      api.people
        .memorialMatches(memorialId, fullName.trim())
        .then((rows) => {
          if (!cancelled) setMatches(rows);
        })
        .catch(() => {
          if (!cancelled) setMatches([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [memorialId, fullName, isLiving]);

  if (isLiving) return null;

  return (
    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
      <p className="text-sm font-medium text-maroon-800">
        Link to their memorial page
      </p>
      <p className="mt-1 text-xs text-stone-500">
        Matching Kalvettu pages appear from the name. Linking lets visitors open
        that person’s own memorial.
      </p>
      {linkedMemorialSlug && (
        <p className="mt-2 text-sm text-stone-700">
          Linked to{" "}
          <a
            href={`/memorial/${linkedMemorialSlug}`}
            className="text-maroon-700 underline"
            target="_blank"
            rel="noreferrer"
          >
            /memorial/{linkedMemorialSlug}
          </a>{" "}
          <button
            type="button"
            className="text-xs text-stone-500 underline"
            onClick={() =>
              onChange({ linkedMemorialId: null, linkedMemorialSlug: null })
            }
          >
            Unlink
          </button>
        </p>
      )}
      {loading && (
        <p className="mt-2 text-xs text-stone-500">Looking for matching pages…</p>
      )}
      {!loading && matches.length === 0 && fullName.trim().length >= 2 && (
        <p className="mt-2 text-xs text-stone-500">
          No matching memorial pages found for this name.
        </p>
      )}
      {matches.length > 0 && (
        <ul className="mt-2 space-y-2">
          {matches.map((match) => {
            const selected = linkedMemorialId === match.memorialId;
            return (
              <li key={match.memorialId}>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      linkedMemorialId: match.memorialId,
                      linkedMemorialSlug: match.slug,
                    })
                  }
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                    selected
                      ? "border-maroon-600 bg-maroon-50"
                      : "border-stone-200 bg-white hover:border-maroon-300"
                  }`}
                >
                  <span className="font-medium text-stone-800">
                    {match.fullName}
                  </span>
                  {match.tamilName && (
                    <span className="mt-0.5 block text-xs text-stone-500">
                      {match.tamilName}
                    </span>
                  )}
                  <span className="mt-0.5 block text-xs text-stone-400">
                    /memorial/{match.slug}
                    {match.match === "exact" ? " · exact name" : " · similar name"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
