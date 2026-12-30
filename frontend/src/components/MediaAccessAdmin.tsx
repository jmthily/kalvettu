"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type {
  FamilyMember,
  MediaAccessRequest,
  Memorial,
} from "@/lib/types";
import { SearchableSelect } from "@/components/SearchableSelect";

export function MediaAccessAdmin({
  memorialId,
  memorial,
  onMemorialChange,
}: {
  memorialId: string;
  memorial: Memorial | null;
  onMemorialChange: (next: Memorial) => void;
}) {
  const [requests, setRequests] = useState<MediaAccessRequest[]>([]);
  const [people, setPeople] = useState<FamilyMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const visibility =
    memorial?.mediaVisibility === "public" ? "public" : "private";

  const load = useCallback(async () => {
    try {
      const [rows, family] = await Promise.all([
        api.media.listAccess(memorialId),
        api.memorials.listPeoplePublic(memorialId),
      ]);
      setRequests(rows);
      setPeople(family);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load media requests"
      );
    }
  }, [memorialId]);

  useEffect(() => {
    load();
  }, [load]);

  const pending = useMemo(
    () => requests.filter((r) => r.status === "pending"),
    [requests]
  );
  const granted = useMemo(
    () => requests.filter((r) => r.status === "approved"),
    [requests]
  );
  const declined = useMemo(
    () => requests.filter((r) => r.status === "denied"),
    [requests]
  );

  async function setVisibility(next: "private" | "public") {
    if (!memorial) return;
    try {
      const res = await api.media.setVisibility(memorialId, next);
      onMemorialChange({ ...memorial, mediaVisibility: res.mediaVisibility });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update media visibility"
      );
    }
  }

  async function updateRequest(
    email: string,
    patch: { status?: MediaAccessRequest["status"]; linkedPersonId?: string }
  ) {
    setBusyEmail(email);
    setError(null);
    try {
      await api.media.updateAccess(memorialId, { email, ...patch });
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update this request"
      );
    } finally {
      setBusyEmail(null);
    }
  }

  return (
    <div className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="font-serif text-lg text-maroon-800">Media privacy</h3>
        <p className="mt-1 text-sm text-stone-600">
          Private media stays hidden until someone requests permission with
          their email. Link each request to a family-tree person, then grant
          or decline. Granted and declined requests are listed separately.
          Each later view is counted when they request permission again.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setVisibility("private")}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            visibility === "private"
              ? "bg-maroon-700 text-white"
              : "border border-stone-300 text-stone-700"
          }`}
        >
          Private — request permission
        </button>
        <button
          type="button"
          onClick={() => setVisibility("public")}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            visibility === "public"
              ? "bg-maroon-700 text-white"
              : "border border-stone-300 text-stone-700"
          }`}
        >
          Public — anyone can view
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <RequestGroup
        title={`Pending requests (${pending.length})`}
        empty="No pending media requests."
        rows={pending}
        people={people}
        busyEmail={busyEmail}
        onUpdate={updateRequest}
      />
      <RequestGroup
        title={`Granted (${granted.length})`}
        empty="No granted requests yet."
        rows={granted}
        people={people}
        busyEmail={busyEmail}
        onUpdate={updateRequest}
      />
      <RequestGroup
        title={`Declined (${declined.length})`}
        empty="No declined requests yet."
        rows={declined}
        people={people}
        busyEmail={busyEmail}
        onUpdate={updateRequest}
      />
    </div>
  );
}

function RequestGroup({
  title,
  empty,
  rows,
  people,
  busyEmail,
  onUpdate,
}: {
  title: string;
  empty: string;
  rows: MediaAccessRequest[];
  people: FamilyMember[];
  busyEmail: string | null;
  onUpdate: (
    email: string,
    patch: { status?: MediaAccessRequest["status"]; linkedPersonId?: string }
  ) => Promise<void>;
}) {
  return (
    <section>
      <h4 className="font-medium text-maroon-800">{title}</h4>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-stone-500">{empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {rows.map((row) => (
            <div
              key={row.mediaId}
              className="rounded-lg border border-stone-200 p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-stone-800">{row.email}</p>
                  <p className="text-xs text-stone-500">
                    {row.visitorType === "friend" ? "Friend" : "Family"}
                    {row.name ? ` · ${row.name}` : ""}
                    {` · ${row.viewCount ?? 0} view${
                      (row.viewCount ?? 0) === 1 ? "" : "s"
                    }`}
                  </p>
                  {row.status === "approved" && (
                    <p className="text-xs text-emerald-800">
                      Granted
                      {row.approvedBy ? ` by ${row.approvedBy}` : ""}
                      {row.approvedAt
                        ? ` · ${new Date(row.approvedAt).toLocaleString()}`
                        : ""}
                    </p>
                  )}
                  {row.status === "denied" && (
                    <p className="text-xs text-red-700">
                      Declined
                      {row.deniedBy ? ` by ${row.deniedBy}` : ""}
                      {row.deniedAt
                        ? ` · ${new Date(row.deniedAt).toLocaleString()}`
                        : ""}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-2 block text-sm text-stone-700">
                <label
                  htmlFor={`link-family-${row.email}`}
                  className="block"
                >
                  Link in family tree
                </label>
                <div className="mt-1">
                  <SearchableSelect
                    id={`link-family-${row.email}`}
                    value={row.linkedPersonId ?? ""}
                    disabled={busyEmail === row.email}
                    onChange={(linkedPersonId) => {
                      if (linkedPersonId) {
                        void onUpdate(row.email, { linkedPersonId });
                      }
                    }}
                    searchPlaceholder="Search family members…"
                    emptyOption={{ value: "", label: "Choose a family member" }}
                    selectClassName="w-full rounded-lg border border-stone-300 px-3 py-2"
                    options={people.map((person) => ({
                      value: person.personId,
                      label: person.relationship
                        ? `${person.fullName} — ${person.relationship}`
                        : person.fullName,
                    }))}
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {row.status !== "approved" && (
                  <button
                    type="button"
                    disabled={busyEmail === row.email || !row.linkedPersonId}
                    onClick={() =>
                      onUpdate(row.email, {
                        status: "approved",
                        linkedPersonId: row.linkedPersonId,
                      })
                    }
                    className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs text-white disabled:opacity-50"
                  >
                    Grant access
                  </button>
                )}
                {row.status !== "denied" && (
                  <button
                    type="button"
                    disabled={busyEmail === row.email}
                    onClick={() => onUpdate(row.email, { status: "denied" })}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-700"
                  >
                    Decline
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
