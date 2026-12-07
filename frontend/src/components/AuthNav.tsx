"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { clearAuth, isAuthenticated } from "@/lib/auth";

function useAuthState() {
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const on = isAuthenticated();
      setAuthed(on);
      if (!on) {
        setEmail(null);
        return;
      }
      api.auth
        .me()
        .then((me) => setEmail(me.email))
        .catch(() => setEmail(null));
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  return [authed, setAuthed, email] as const;
}

/** "Home" goes to the dashboard when signed in, public home when not. */
export function AuthHomeLink({
  className,
  onNavigate,
}: {
  className?: string;
  /** Optional callback so parent components can close mobile menus. */
  onNavigate?: () => void;
}) {
  const [authed] = useAuthState();
  return (
    <Link
      href={authed ? "/dashboard" : "/"}
      className={className}
      onClick={() => onNavigate?.()}
    >
      Home
    </Link>
  );
}

/** "Sign in" when signed out; email + "Sign out" when signed in. */
export function AuthSignLink({
  className,
  onNavigate,
}: {
  className?: string;
  /** Optional callback so parent components can close mobile menus. */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [authed, setAuthed, email] = useAuthState();

  if (!authed) {
    return (
      <Link href="/login" className={className} onClick={() => onNavigate?.()}>
        Sign in
      </Link>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      {email && (
        <span className="hidden max-w-[14rem] truncate text-stone-500 sm:inline" title={email}>
          {email}
        </span>
      )}
      <button
        type="button"
        className={className}
        onClick={() => {
          clearAuth();
          setAuthed(false);
          router.push("/");
          onNavigate?.();
        }}
      >
        Sign out
      </button>
    </span>
  );
}
