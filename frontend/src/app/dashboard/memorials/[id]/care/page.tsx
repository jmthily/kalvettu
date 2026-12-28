"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { formatDate } from "@/lib/utils";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import type { CareGesture, Memorial } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

const CARE_GESTURE_LABEL: Record<CareGesture["gesture"], string> = {
  flowers: "Leave flowers",
  garland: "Offer a garland",
  lamp: "Light a lamp",
  candle: "Light a candle",
  prayer: "Offer a prayer",
  incense: "Leave incense",
  leaves: "Leave leaves",
};

export default function MemorialCarePage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [care, setCare] = useState<CareGesture[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      setError(null);
      try {
        const [m, c] = await Promise.all([
          api.memorials.get(id),
          api.care.list(id),
        ]);
        if (cancelled) return;
        setMemorial(m);
        setCare(c);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to load care gestures");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  async function handleApprove(careId: string) {
    setBusyId(careId);
    setError(null);
    try {
      await api.care.approve(id, careId);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not approve care gesture");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(careId: string) {
    setBusyId(careId);
    setError(null);
    try {
      await api.care.reject(id, careId);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove care gesture");
    } finally {
      setBusyId(null);
    }
  }

  const pending = care.filter((c) => !c.approved);
  const published = care.filter((c) => c.approved);

  return (
    <DashboardShell>
      <div className="mb-6">
        <Link href="/dashboard/memorials" className="text-sm text-maroon-700 underline">
          ← Back to memorials
        </Link>
      </div>

      <MemorialAdminTabs memorialId={id} active="care" />

      <SectionTitle
        title={memorial ? `Care — ${memorial.fullName}` : "Care"}
        subtitle="Approve and manage flowers, garlands, lamps, candles, prayers, incense, and leaves"
      />

      {error && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700"
          >
            Retry
          </button>
        </div>
      )}

      {!memorial && !error ? (
        <p className="mt-8 text-stone-500">Loading…</p>
      ) : !memorial ? null : (
        <div className="mt-8 space-y-10">
          <section>
            <h3 className="font-serif text-lg text-maroon-800">
              Pending approval ({pending.length})
            </h3>
            {pending.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">No care gestures waiting for review.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {pending.map((c) => (
                  <li key={c.careId} className="rounded-xl border border-gold-200 bg-gold-50/50 p-5">
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-maroon-800">
                          {CARE_GESTURE_LABEL[c.gesture] ?? c.gesture}
                        </p>
                        <p className="text-sm text-stone-500">From {c.name || "Anonymous"}</p>
                      </div>
                      <time className="text-xs text-stone-400">{formatDate(c.createdAt)}</time>
                    </div>
                    {c.note && <p className="text-sm text-stone-700">{c.note}</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === c.careId}
                        onClick={() => handleApprove(c.careId)}
                        className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c.careId}
                        onClick={() => handleReject(c.careId)}
                        className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-white disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="font-serif text-lg text-maroon-800">
              Published ({published.length})
            </h3>
            {published.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">Approved care gestures will appear on the public memorial page.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {published.map((c) => (
                  <li key={c.careId} className="rounded-xl border border-stone-200 bg-white p-5">
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-maroon-800">
                          {CARE_GESTURE_LABEL[c.gesture] ?? c.gesture}
                        </p>
                        <p className="text-sm text-stone-500">From {c.name || "Anonymous"}</p>
                      </div>
                      <time className="text-xs text-stone-400">{formatDate(c.createdAt)}</time>
                    </div>
                    {c.note && <p className="text-sm text-stone-700">{c.note}</p>}
                    <div className="mt-4">
                      <button
                        type="button"
                        disabled={busyId === c.careId}
                        onClick={() => handleReject(c.careId)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
