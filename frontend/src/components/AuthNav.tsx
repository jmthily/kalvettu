"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearAuth, isAuthenticated } from "@/lib/auth";

function useAuthState() {
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const sync = () => setAuthed(isAuthenticated());
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  return [authed, setAuthed] as const;
}

/** "Home" goes to the dashboard when signed in, public home when not. */
export function AuthHomeLink({ className }: { className?: string }) {
  const [authed] = useAuthState();
  return (
    <Link href={authed ? "/dashboard" : "/"} className={className}>
      Home
    </Link>
  );
}

/** "Sign in" when signed out; "Sign out" (clears the token) when signed in. */
export function AuthSignLink({ className }: { className?: string }) {
  const router = useRouter();
  const [authed, setAuthed] = useAuthState();

  if (!authed) {
    return (
      <Link href="/login" className={className}>
        Sign in
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        clearAuth();
        setAuthed(false);
        router.push("/");
      }}
    >
      Sign out
    </button>
  );
}
