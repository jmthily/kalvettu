"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { setAuthToken } from "@/lib/auth";
import { FormInput } from "@/components/FormInput";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  function syncPasswordFromDom() {
    const el = passwordRef.current;
    if (el && el.value !== password) {
      setPassword(el.value);
    }
  }

  function toggleShowPassword() {
    // Autofill often fills the DOM without updating React state — sync first
    // so Show doesn't remount/reveal an empty field.
    syncPasswordFromDom();
    setShowPassword((v) => !v);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    syncPasswordFromDom();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "");
    const pw = String(fd.get("password") || passwordRef.current?.value || password);

    try {
      const res = await api.auth.login(email, pw);
      setAuthToken(res.accessToken);
      router.push(searchParams.get("redirect") || "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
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
          <p className="mt-2 text-stone-600">Admin login</p>
        </div>
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <FormInput label="Email" name="email" type="email" required />

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-stone-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                ref={passwordRef}
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onInput={(e) => setPassword(e.currentTarget.value)}
                autoComplete="current-password"
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 pr-20 text-stone-900 placeholder:text-stone-400 focus:border-maroon-400 focus:outline-none focus:ring-2 focus:ring-maroon-100"
              />
              <button
                type="button"
                onClick={toggleShowPassword}
                className="absolute inset-y-0 right-2 z-10 my-auto h-8 rounded px-2 text-xs font-medium text-maroon-700 hover:bg-maroon-50 hover:text-maroon-800"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="text-right">
            <Link href="/forgot-password" className="text-sm text-maroon-700 underline">
              Forgot password?
            </Link>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-maroon-700 py-2.5 font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-stone-600">
          First time?{" "}
          <Link href="/setup" className="text-maroon-700 underline">
            Create admin account
          </Link>
        </p>
      </div>
    </div>
  );
}
