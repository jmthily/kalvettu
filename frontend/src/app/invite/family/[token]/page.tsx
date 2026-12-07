"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { setAuthToken } from "@/lib/auth";

type InvitePayload = {
  invite: {
    email: string;
    expiresAt: string;
    inviteeName?: string;
    editScope?: {
      rootPersonId: string;
      include: "person" | "person_and_children";
    };
  };
  profile: { profileId: string; fullName: string; slug: string };
  person: { fullName: string; relationshipLabel: string } | null;
};

export default function FamilyInvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [payload, setPayload] = useState<InvitePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.invites
      .getFamily(token)
      .then((data) => {
        if (!cancelled) setPayload(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Invite not found");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.invites.respondFamily(token, "accept");
      if (res.needsAuth) {
        setError(
          "This invitation needs a signed-in account. Family editor invites should not require that — ask the memorial admin to resend."
        );
        return;
      }
      if (res.accessToken && res.profileId) {
        setAuthToken(res.accessToken);
        router.push(`/contribute/family/${res.profileId}`);
        return;
      }
      setError("Invitation accepted, but no editor session was returned.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept invite");
    } finally {
      setBusy(false);
    }
  }

  if (error && !payload) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 sm:py-16 text-center">
        <p className="text-red-600">{error}</p>
        <Link href="/" className="mt-4 inline-block text-maroon-700 underline">
          Back home
        </Link>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 sm:py-16 text-center text-stone-500">
        Loading invitation…
      </div>
    );
  }

  const isEditor = Boolean(payload.invite.editScope);
  const rootName = payload.person?.fullName ?? "a family member";
  const scopeLabel =
    payload.invite.editScope?.include === "person_and_children"
      ? `${rootName} and their children`
      : rootName;

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <Link href="/" className="font-serif text-2xl font-bold text-maroon-800">
        Kalvettu
      </Link>
      <div className="mt-8 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
        <h1 className="font-serif text-2xl text-maroon-800">Family invitation</h1>
        <p className="mt-2 text-stone-600">
          Memorial for <strong>{payload.profile.fullName}</strong>
        </p>
        {isEditor ? (
          <p className="mt-3 text-sm text-stone-600">
            Hi {payload.invite.inviteeName || payload.invite.email} — you’ve been
            invited to update <strong>{scopeLabel}</strong> on this family tree.
          </p>
        ) : (
          <p className="mt-3 text-sm text-stone-600">
            You’ve been invited as{" "}
            <strong>{payload.person?.relationshipLabel ?? "family"}</strong>
            {payload.person ? ` (${payload.person.fullName})` : ""}.
          </p>
        )}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={() => void accept()}
          className="mt-6 w-full rounded-lg bg-maroon-700 py-2.5 text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {busy ? "Accepting…" : isEditor ? "Accept & edit details" : "Accept invitation"}
        </button>
      </div>
    </div>
  );
}
