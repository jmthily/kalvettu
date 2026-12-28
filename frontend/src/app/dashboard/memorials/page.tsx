"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { MemorialCard } from "@/components/MemorialCard";
import { SectionTitle } from "@/components/SectionTitle";
import type { AdminAccount, Memorial } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function MemorialsPage() {
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [me, setMe] = useState<AdminAccount | null>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.memorials
      .list()
      .then(setMemorials)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
    api.auth
      .me()
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setMeLoaded(true));
  }, []);

  const isOwner = me?.isOwner ?? false;
  // When /auth/me is missing (stale App Runner), me stays null after load.
  // Don't treat that as empty grants or Edit/Family links disappear — API still enforces access.
  const meUnavailable = meLoaded && me === null;
  const showOwnerActions = isOwner || meUnavailable;

  return (
    <DashboardShell>
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
        <SectionTitle title="Memorials" subtitle="Pages you manage" />
        {showOwnerActions && (
          <Link
            href="/dashboard/memorials/new"
            className="inline-flex w-full items-center justify-center rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 sm:w-auto"
          >
            + Create New
          </Link>
        )}
      </div>

      {error && <p className="text-red-600">{error}</p>}
      {meUnavailable && !error && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Admin profile API (<code className="text-xs">/api/auth/me</code>) is unavailable.
          Redeploy the App Runner backend so Edit, Family, Events, and Care links work fully.
        </p>
      )}

      {memorials.length === 0 && !error ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center sm:p-12">
          <p className="text-lg text-stone-600">No memorials yet.</p>
          {showOwnerActions && (
            <Link
              href="/dashboard/memorials/new"
              className="mt-6 inline-block rounded-lg bg-maroon-700 px-6 py-2.5 text-white"
            >
              Create your first memorial
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {memorials.map((m) => (
            <MemorialCard
              key={m.memorialId}
              memorial={m}
              permissions={
                meUnavailable || isOwner
                  ? undefined
                  : (me?.grants?.[m.memorialId] ?? [])
              }
            />
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
