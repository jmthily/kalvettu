"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import { copyTextToClipboard, formatDate } from "@/lib/utils";
import type {
  AdminAccount,
  AdminInvite,
  Memorial,
  MemorialGrants,
  MemorialPermission,
} from "@/lib/types";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { memorialHasFeature } from "@/lib/plans";

const PAGE_PERMISSIONS: { id: MemorialPermission; label: string; hint: string }[] = [
  { id: "memorial", label: "Memorial", hint: "Edit details & profile photo" },
  { id: "family", label: "Family tree", hint: "Add, edit & remove family members" },
  { id: "tributes", label: "Tributes", hint: "Approve, edit, delete & add tributes" },
  { id: "media", label: "Media", hint: "Approve, delete & upload photos" },
];

const ALL: MemorialPermission[] = PAGE_PERMISSIONS.map((p) => p.id);

function togglePerm(
  grants: MemorialGrants,
  memorialId: string,
  perm: MemorialPermission
): MemorialGrants {
  const current = grants[memorialId] ?? [];
  const next = current.includes(perm)
    ? current.filter((p) => p !== perm)
    : [...current, perm];
  return { ...grants, [memorialId]: next };
}

function GrantsMatrix({
  memorials,
  value,
  onChange,
}: {
  memorials: Memorial[];
  value: MemorialGrants;
  onChange: (g: MemorialGrants) => void;
}) {
  if (memorials.length === 0) {
    return <p className="text-sm text-stone-500">No memorials yet.</p>;
  }
  return (
    <div className="space-y-4">
      {memorials.map((m) => {
        const perms = value[m.memorialId] ?? [];
        const allOn = ALL.every((p) => perms.includes(p));
        return (
          <div
            key={m.memorialId}
            className="rounded-lg border border-stone-100 bg-stone-50 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-stone-800">{m.fullName}</p>
              <button
                type="button"
                className="text-xs font-medium text-maroon-700 hover:underline"
                onClick={() =>
                  onChange({
                    ...value,
                    [m.memorialId]: allOn ? [] : [...ALL],
                  })
                }
              >
                {allOn ? "Clear all" : "All pages"}
              </button>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PAGE_PERMISSIONS.map((page) => (
                <label
                  key={page.id}
                  className="flex items-start gap-2 text-sm text-stone-700"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={perms.includes(page.id)}
                    onChange={() => onChange(togglePerm(value, m.memorialId, page.id))}
                  />
                  <span>
                    {page.label}
                    <span className="block text-xs text-stone-500">{page.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function inviteStatusLabel(status: AdminInvite["status"]) {
  if (status === "pending") return "Pending";
  if (status === "expired") return "Expired";
  if (status === "accepted") return "Activated";
  return "Revoked";
}

export default function AdminsPage() {
  const [me, setMe] = useState<AdminAccount | null>(null);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [invites, setInvites] = useState<AdminInvite[]>([]);
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [grants, setGrants] = useState<Record<string, MemorialGrants>>({});
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteGrants, setInviteGrants] = useState<MemorialGrants>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const inviteLinkRef = useRef<HTMLTextAreaElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const current = await api.auth.me();
    setMe(current);
    const mems = await api.memorials.list();
    setMemorials(mems);
    if (current.isOwner) {
      const [all, inviteList] = await Promise.all([
        api.auth.admins(),
        api.auth.listAdminInvites(),
      ]);
      setAdmins(all);
      setInvites(inviteList);
      setGrants(
        Object.fromEntries(all.map((a) => [a.email, a.grants ?? {}]))
      );
    }
  }, []);

  useEffect(() => {
    load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load admins")
    );
  }, [load]);

  useEffect(() => {
    if (!lastInviteLink) return;
    setCopyState("idle");
    const field = inviteLinkRef.current;
    if (!field) return;
    field.focus();
    field.select();
  }, [lastInviteLink]);

  async function copyInviteLink() {
    if (!lastInviteLink) return;
    const ok = await copyTextToClipboard(lastInviteLink, inviteLinkRef.current);
    setCopyState(ok ? "copied" : "failed");
    if (ok) {
      window.setTimeout(() => {
        setCopyState((current) => (current === "copied" ? "idle" : current));
      }, 2500);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    setLastInviteLink(null);
    setCopyState("idle");
    try {
      const res = await api.auth.inviteAdmin(inviteEmail.trim(), inviteGrants);
      if (res.alreadyAdmin) {
        setMessage(
          `${inviteEmail} already had an account — their page permissions have been updated. No email was sent.`
        );
      } else if (res.emailDelivered) {
        setMessage(
          `Invite email sent to ${inviteEmail}. Link is valid for 7 days.`
        );
      } else {
        setMessage(
          `Invite created for ${inviteEmail}, but email was not delivered${
            res.emailError ? ` (${res.emailError})` : " (local/dev mode or SES not configured)"
          }. Copy the link below and share it manually.`
        );
      }
      if (res.inviteLink) setLastInviteLink(res.inviteLink);
      setInviteEmail("");
      setInviteGrants({});
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invite");
    } finally {
      setBusy(false);
    }
  }

  async function resendInvite(invite: AdminInvite) {
    setResendingId(invite.inviteId);
    setError(null);
    setMessage(null);
    setLastInviteLink(null);
    setCopyState("idle");
    try {
      const res = await api.auth.resendAdminInvite(invite.inviteId);
      if (res.emailDelivered) {
        setMessage(`Invite email resent to ${invite.email}. Previous link is no longer valid.`);
      } else {
        setMessage(
          `Invite recreated for ${invite.email}, but email was not delivered${
            res.emailError ? ` (${res.emailError})` : ""
          }. Copy the new link below.`
        );
      }
      if (res.inviteLink) setLastInviteLink(res.inviteLink);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend invite");
    } finally {
      setResendingId(null);
    }
  }

  async function saveGrants(admin: AdminAccount) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.auth.updateAdminGrants(admin.email, grants[admin.email] ?? {});
      setMessage(`Saved page permissions for ${admin.email}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save permissions");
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
    <DashboardShell>
      <SectionTitle
        title="Admins"
        subtitle="Invite other admins and choose which pages of each memorial they can manage"
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

      {me && !me.isOwner && (
        <div className="mt-6 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
          <p className="text-sm text-stone-700">
            You are signed in as <strong>{me.email}</strong>. Your page
            permissions:
          </p>
          <div className="mt-3 space-y-3">
            {memorials.map((m) => (
              <div key={m.memorialId}>
                <p className="text-sm font-medium text-stone-800">{m.fullName}</p>
                <p className="text-sm text-stone-600">
                  {(me.grants?.[m.memorialId] ?? [])
                    .map(
                      (p) => PAGE_PERMISSIONS.find((x) => x.id === p)?.label ?? p
                    )
                    .join(", ") || "No pages"}
                </p>
              </div>
            ))}
            {memorials.length === 0 && (
              <p className="text-sm text-stone-600">No memorials granted yet.</p>
            )}
          </div>
          <p className="mt-3 text-xs text-stone-500">
            Only the site owner can invite new admins or change page
            permissions.
          </p>
        </div>
      )}

      {me?.isOwner && (
        <>
          <form
            onSubmit={handleInvite}
            className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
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
                Pages they can manage, per memorial
              </p>
              <p className="mb-2 text-xs text-stone-500">
                For example, tick only <strong>Tributes</strong> if they should
                just approve, edit and delete tributes on that memorial.
              </p>
              <GrantsMatrix
                memorials={memorials.filter((m) =>
                  memorialHasFeature(m, "multiAdmin")
                )}
                value={inviteGrants}
                onChange={setInviteGrants}
              />
              {memorials.some((m) => !memorialHasFeature(m, "multiAdmin")) && (
                <p className="mt-2 text-xs text-stone-500">
                  Remembrance memorials include the owner only. Upgrade to
                  Family or Kalvettu to invite extra admins.
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-maroon-700 px-5 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send invite"}
            </button>
            {lastInviteLink && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                <label htmlFor="admin-invite-link" className="font-medium">
                  Invite link (share manually if email did not arrive)
                </label>
                <textarea
                  id="admin-invite-link"
                  ref={inviteLinkRef}
                  readOnly
                  rows={3}
                  value={lastInviteLink}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mt-2 w-full resize-y break-all rounded-md border border-amber-200 bg-white px-2.5 py-2 text-xs text-stone-800 outline-none focus:border-maroon-700"
                />
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className="rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800"
                    onClick={() => void copyInviteLink()}
                  >
                    {copyState === "copied" ? "Copied" : "Copy link"}
                  </button>
                  {copyState === "copied" && (
                    <p className="text-xs text-green-800">Link copied. Paste it to share.</p>
                  )}
                  {copyState === "failed" && (
                    <p className="text-xs text-amber-900">
                      Select the link above and copy it with ⌘C / Ctrl+C.
                    </p>
                  )}
                </div>
              </div>
            )}
          </form>

          <div className="mt-8">
            <h3 className="font-serif text-lg text-maroon-800">Invite emails</h3>
            <p className="mt-1 text-sm text-stone-600">
              Sent admin invites with expiry. Resend if the link was not activated.
            </p>
            {invites.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">No invites sent yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {invites.map((invite) => {
                  const memorialCount = Object.keys(invite.grants ?? {}).length;
                  const canResend =
                    invite.status === "pending" || invite.status === "expired";
                  return (
                    <div
                      key={invite.inviteId}
                      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-stone-800">{invite.email}</p>
                          <p className="mt-1 text-xs text-stone-500">
                            Sent {formatDate(invite.lastSentAt)} · Expires{" "}
                            {formatDate(invite.expiresAt)}
                            {invite.acceptedAt
                              ? ` · Activated ${formatDate(invite.acceptedAt)}`
                              : ""}
                          </p>
                          <p className="mt-1 text-xs text-stone-500">
                            {memorialCount === 0
                              ? "No memorial pages granted yet"
                              : `${memorialCount} memorial${memorialCount === 1 ? "" : "s"} granted`}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              invite.status === "pending"
                                ? "bg-amber-50 text-amber-800"
                                : invite.status === "expired"
                                  ? "bg-red-50 text-red-700"
                                  : invite.status === "accepted"
                                    ? "bg-green-50 text-green-700"
                                    : "bg-stone-100 text-stone-600"
                            }`}
                          >
                            {inviteStatusLabel(invite.status)}
                          </span>
                          {canResend && (
                            <button
                              type="button"
                              disabled={resendingId === invite.inviteId || busy}
                              onClick={() => resendInvite(invite)}
                              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                            >
                              {resendingId === invite.inviteId ? "Resending…" : "Resend"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-6 space-y-4">
            <h3 className="font-serif text-lg text-maroon-800">Active admins</h3>
            {admins.map((admin) => (
              <div
                key={admin.email}
                className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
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
                    <div className="mt-3">
                      <GrantsMatrix
                        memorials={memorials}
                        value={grants[admin.email] ?? {}}
                        onChange={(g) =>
                          setGrants((prev) => ({ ...prev, [admin.email]: g }))
                        }
                      />
                    </div>
                    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveGrants(admin)}
                        className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
                      >
                        Save permissions
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removeAdmin(admin)}
                        className="w-full rounded-lg border border-red-200 px-4 py-2.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50 sm:w-auto sm:py-2"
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
    </DashboardShell>
  );
}
