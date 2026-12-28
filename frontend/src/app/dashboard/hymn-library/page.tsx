"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import type { HymnLibraryItem } from "@/lib/hymn-library";
import { HYMN_LIBRARY_CATEGORY_OPTIONS } from "@/lib/hymn-library";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

/** Curator inbox for shared Thevaram / thothirappadalkal proposals. */
export default function HymnLibraryReviewPage() {
  const [pending, setPending] = useState<HymnLibraryItem[]>([]);
  const [approved, setApproved] = useState<HymnLibraryItem[]>([]);
  const [isCurator, setIsCurator] = useState(false);
  const [curatorEmail, setCuratorEmail] = useState(
    "maithily.jenosan@gmail.com"
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [pend, all] = await Promise.all([
        api.hymnLibrary.listPending(),
        api.hymnLibrary.list(),
      ]);
      setPending(pend.items);
      setApproved(all.items);
      setIsCurator(pend.isCurator || all.isCurator);
      setCuratorEmail(pend.curatorEmail || all.curatorEmail);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load hymn library");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function approve(id: string) {
    setBusyId(id);
    setMessage(null);
    setError(null);
    try {
      await api.hymnLibrary.approve(id);
      setMessage("Published to the shared pool");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setBusyId(null);
    }
  }

  async function reject(id: string) {
    if (!window.confirm("Reject and discard this proposal?")) return;
    setBusyId(id);
    setMessage(null);
    setError(null);
    try {
      await api.hymnLibrary.reject(id);
      setMessage("Proposal discarded");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setBusyId(null);
    }
  }

  function categoryLabel(cat: string) {
    return (
      HYMN_LIBRARY_CATEGORY_OPTIONS.find((o) => o.value === cat)?.label ?? cat
    );
  }

  return (
    <DashboardShell>
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <SectionTitle
        title="Shared hymn library"
        subtitle="தேவாரம் and thothirappadalkal texts shared across memorials. Corrections to existing entries are approved only by the curator."
      />

      {error && (
        <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      <p className="mb-4 text-xs text-stone-600">
        Curator: <strong>{curatorEmail}</strong>
        {isCurator ? " (you)" : " — you can browse approved texts; approval needs the curator login."}
      </p>

      <section className="mb-6 space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
        <h2 className="font-medium text-maroon-900">
          Pending review ({pending.length})
        </h2>
        {!isCurator && (
          <p className="text-xs text-stone-600">
            Sign in as {curatorEmail} to approve or reject these.
          </p>
        )}
        {pending.length === 0 ? (
          <p className="text-sm text-stone-500">No pending proposals.</p>
        ) : (
          pending.map((item) => (
            <article
              key={item.hymnId}
              className="rounded-lg border border-stone-200 bg-white p-3 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-maroon-900" lang="ta">
                    {item.tamilTitle || item.title}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {item.status === "pending_edit"
                      ? "Correction"
                      : "New entry"}{" "}
                    · {categoryLabel(item.category)} · from{" "}
                    {item.proposedByEmail}
                    {item.memorialName ? ` · ${item.memorialName}` : ""}
                  </p>
                </div>
                {isCurator && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === item.hymnId}
                      onClick={() => void approve(item.hymnId)}
                      className="rounded bg-maroon-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-maroon-800 disabled:opacity-40"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.hymnId}
                      onClick={() => void reject(item.hymnId)}
                      className="rounded border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-40"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
              {item.note && (
                <p className="mt-1 text-xs text-stone-600">Note: {item.note}</p>
              )}
              <pre
                className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded border border-stone-100 bg-cream-50/60 p-2 text-xs leading-relaxed text-stone-800"
                lang="ta"
              >
                {item.text}
              </pre>
            </article>
          ))
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="font-medium text-maroon-900">
          Approved in pool ({approved.length})
        </h2>
        {approved.length === 0 ? (
          <p className="text-sm text-stone-500">
            Pool is empty. From Print Kalvettu → hymn sections, use “Add /
            update in pool”.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {approved.map((item) => (
              <li key={item.hymnId} className="py-2">
                <p className="font-medium text-stone-800" lang="ta">
                  {item.tamilTitle || item.title}
                </p>
                <p className="text-[11px] text-stone-500">
                  {categoryLabel(item.category)}
                  {item.updatedAt
                    ? ` · updated ${item.updatedAt.slice(0, 10)}`
                    : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardShell>
  );
}
