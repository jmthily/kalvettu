"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AdminAccount, Memorial } from "@/lib/types";

export function TransferMemorialOwnerSection({
  memorialId,
  memorial,
  onTransferred,
}: {
  memorialId: string;
  memorial: Memorial;
  onTransferred: () => void;
}) {
  const [me, setMe] = useState<AdminAccount | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [revokePrevious, setRevokePrevious] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    inviteLink?: string;
    emailDelivered?: boolean;
  } | null>(null);

  useEffect(() => {
    void api.auth.me().then(setMe).catch(() => setMe(null));
  }, []);

  const primary = memorial.primaryAdminEmail?.toLowerCase();
  const myEmail = me?.email?.toLowerCase();
  const canTransfer =
    me &&
    (me.isOwner || (primary && primary === myEmail));

  if (!canTransfer) return null;

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.memorials.transferOwner(memorialId, {
        newOwnerEmail: newEmail.trim(),
        revokePreviousOwner: revokePrevious,
      });
      setResult({
        inviteLink: res.inviteLink,
        emailDelivered: res.emailDelivered,
      });
      setNewEmail("");
      onTransferred();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-gold-200/90 bg-gold-50/40 p-5">
      <h3 className="font-serif text-lg text-maroon-800">Memorial owner admin</h3>
      <p className="mt-1 text-sm text-stone-600">
        The family owner admin has full dashboard access for this memorial. Use
        this when handing off from personalised assistance or when leadership
        changes in the family.
      </p>
      {primary ? (
        <p className="mt-3 text-sm text-stone-800">
          Current owner admin:{" "}
          <span className="font-medium text-maroon-900">{memorial.primaryAdminEmail}</span>
        </p>
      ) : (
        <p className="mt-3 text-sm text-amber-900">
          No family owner is set yet. Only the site owner can assign the first one.
        </p>
      )}

      <form onSubmit={(e) => void handleTransfer(e)} className="mt-4 space-y-3">
        <label className="block text-sm text-stone-700">
          Transfer to email
          <input
            type="email"
            required
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
            placeholder="family.contact@example.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
        </label>
        <label className="flex items-start gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            className="mt-1"
            checked={revokePrevious}
            onChange={(e) => setRevokePrevious(e.target.checked)}
          />
          <span>
            Remove this memorial from the previous owner&apos;s access (recommended
            when handing off from assistance). The site owner always keeps full
            access.
          </span>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {busy ? "Transferring…" : "Transfer owner admin"}
        </button>
      </form>

      {result?.inviteLink && (
        <p className="mt-3 text-sm text-stone-700">
          {result.emailDelivered
            ? "Invitation email sent."
            : "Copy this invite link for the new owner:"}{" "}
          <a
            href={result.inviteLink}
            className="break-all text-maroon-700 underline"
            target="_blank"
            rel="noreferrer"
          >
            {result.inviteLink}
          </a>
        </p>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}