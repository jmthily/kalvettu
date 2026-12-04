"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import type { AdminAccount, Memorial } from "@/lib/types";

export default function AdminsPage() {
  const [me, setMe] = useState<AdminAccount | null>(null);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [grants, setGrants] = useState<Record<string, string[]>>({});
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMemorialIds, setInviteMemorialIds] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const current = await api.auth.me();
    setMe(current);
    const mems = await api.memorials.list();
    setMemorials(mems);
    if (current.isOwner) {
      const all = await api.auth.admins();
      setAdmins(all);
      setGrants(
        Object.fromEntries(all.map((a) => [a.email, a.memorialIds ?? []]))
      );
    }
  }, []);

  useEffect(() => {
    load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load admins")
    );
  }, [load]);

  function toggle(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.auth.inviteAdmin(
        inviteEmail.trim(),
        inviteMemorialIds
      );
      setMessage(
        res.alreadyAdmin
          ? `${inviteEmail} already had an account — their memorial access has been updated.`
          : `Invite sent to ${inviteEmail}. They set their own password from the invite link (valid 7 days). Locally, the link is printed in the backend terminal.`
      );
      setInviteEmail("");
      setInviteMemorialIds([]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invite");
    } finally {
      setBusy(false);
    }
  }

  async function saveGrants(admin: AdminAccount) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.auth.updateAdminGrants(admin.email, grants[admin.email] ?? []);
      setMessage(`Saved memorial access for ${admin.email}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save access");
    } finally {
      setBusy(false);
    }
  }

  async function removeAdmin(admin: AdminAccount) {
    if (!window.confirm(`Remove admin account ${admin.email}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.auth.removeAdmin(admin.email);
      setMessage(`Removed ${admin.email}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove admin");
    } finally {
      setBusy(false);
    }
  }

  if (!me && !error) return <p className="p-6 text-stone-500">Loading…</p>;

  return (
    <div className="mx-auto max-w-3xl p-6 lg:p-8">
      <SectionTitle
        title="Admins"
        subtitle="Invite other admins and choose which memorial pages each one can fully manage"
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

      {me && !me.isOwner && (
        <div className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-stone-700">
            You are signed in as <strong>{me.email}</strong>. You have full
            admin control of these memorial pages:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
            {memorials.map((m) => (
              <li key={m.memorialId}>{m.fullName}</li>
            ))}
            {memorials.length === 0 && <li>No memorials granted yet.</li>}
          </ul>
          <p className="mt-3 text-xs text-stone-500">
            Only the site owner can invite new admins or change who manages
            which page.
          </p>
        </div>
      )}

      {me?.isOwner && (
        <>
          <form
            onSubmit={handleInvite}
            className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <h3 className="font-serif text-lg text-maroon-800">Invite an admin</h3>
            <FormInput
              label="Admin email"
              name="invite_email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="family.member@example.com"
            />
            <div>
              <p className="text-sm font-medium text-stone-700">
                They can fully manage these memorial pages
              </p>
              <div className="mt-2 space-y-2">
                {memorials.map((m) => (
                  <label
                    key={m.memorialId}
                    className="flex items-center gap-2 text-sm text-stone-700"
                  >
                    <input
                      type="checkbox"
                      checked={inviteMemorialIds.includes(m.memorialId)}
                      onChange={() =>
                        setInviteMemorialIds((prev) => toggle(prev, m.memorialId))
                      }
                    />
                    {m.fullName}
                  </label>
                ))}
                {memorials.length === 0 && (
                  <p className="text-sm text-stone-500">No memorials yet.</p>
                )}
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-maroon-700 px-5 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send invite"}
            </button>
          </form>

          <div className="mt-6 space-y-4">
            {admins.map((admin) => (
              <div
                key={admin.email}
                className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-stone-800">{admin.email}</p>
                  {admin.isOwner ? (
                    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-medium text-gold-700">
                      Site owner — all pages
                    </span>
                  ) : (
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-600">
                      Invited admin
                    </span>
                  )}
                </div>
                {!admin.isOwner && (
                  <>
                    <div className="mt-3 space-y-2">
                      {memorials.map((m) => (
                        <label
                          key={m.memorialId}
                          className="flex items-center gap-2 text-sm text-stone-700"
                        >
                          <input
                            type="checkbox"
                            checked={(grants[admin.email] ?? []).includes(
                              m.memorialId
                            )}
                            onChange={() =>
                              setGrants((prev) => ({
                                ...prev,
                                [admin.email]: toggle(
                                  prev[admin.email] ?? [],
                                  m.memorialId
                                ),
                              }))
                            }
                          />
                          {m.fullName}
                        </label>
                      ))}
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveGrants(admin)}
                        className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
                      >
                        Save access
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removeAdmin(admin)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Remove admin
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
