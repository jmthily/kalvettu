"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";

export default function AcceptAdminInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token) {
      setError("Missing invite token. Use the link from your invite email.");
      return;
    }
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password"));
    const confirm = String(fd.get("confirm_password"));
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.auth.acceptInvite(token, password);
      router.push("/login?invited=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept invite");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="font-serif text-3xl font-bold text-maroon-800">
            Kalvettu
          </Link>
          <p className="mt-2 text-stone-600">
            You&apos;ve been invited to help manage memorial pages. Set your
            password to accept.
          </p>
        </div>
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <FormInput label="Password" name="password" type="password" required minLength={8} />
          <FormInput label="Confirm password" name="confirm_password" type="password" required minLength={8} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-maroon-700 py-2.5 font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {loading ? "Accepting…" : "Accept invite"}
          </button>
        </form>
      </div>
    </div>
  );
}
