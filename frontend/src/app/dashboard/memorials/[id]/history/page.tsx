"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanFeatureGate } from "@/components/PlanFeatureGate";
import type { HistoryEntry, Memorial } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

const ACTION_LABEL: Record<HistoryEntry["action"], string> = {
  create: "Created",
  update: "Edited",
  delete: "Deleted",
  approve: "Approved",
  decline: "Declined",
  reorder: "Reordered",
};

export default function MemorialHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.memorials
      .get(id)
      .then(setMemorial)
      .catch(() => setMemorial(null));
    api.memorials
      .history(id)
      .then(setEntries)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load history")
      );
  }, [id]);

  return (
    <DashboardShell>
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>
      <MemorialAdminTabs memorialId={id} active="history" plan={memorial?.plan} />
      <div className="mt-4">
        <SectionTitle
          title="History"
          subtitle={
            memorial
              ? `Who changed what on ${memorial.fullName}'s page, and when`
              : "Who changed what, and when"
          }
        />
      </div>

      <PlanFeatureGate
        memorialId={id}
        plan={memorial?.plan}
        ready={Boolean(memorial)}
        feature="history"
        title="Edit history needs a higher plan"
      >
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {!error && entries.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-600">
          <p>No changes recorded yet.</p>
          <p className="mt-2 text-xs text-stone-500">
            History starts recording once the KalvettuHistory table exists and
            edits are made (details, family members, tributes, photos).
          </p>
        </div>
      )}

      <ol className="mt-6 space-y-3">
        {entries.map((entry) => (
          <li
            key={entry.historyId}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-maroon-50 px-2.5 py-0.5 font-medium text-maroon-700">
                {entry.summary.startsWith("Granted media access")
                  ? "Granted"
                  : ACTION_LABEL[entry.action] ?? entry.action}
              </span>
              <span className="capitalize text-stone-500">{entry.entity}</span>
              <span className="text-stone-400">
                {new Date(entry.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-800">{entry.summary}</p>
            <p className="mt-1 text-xs text-stone-500">by {entry.actorEmail}</p>
          </li>
        ))}
      </ol>
      </PlanFeatureGate>
    </DashboardShell>
  );
}
