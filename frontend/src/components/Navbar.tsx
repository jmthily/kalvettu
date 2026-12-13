"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthSignLink } from "@/components/AuthNav";
import { api } from "@/lib/api";
import { clearAuth } from "@/lib/auth";

const SIDEBAR_KEY = "kalvettu.dashboard.sidebarExpanded";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="border-b border-stone-200 bg-cream-50/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:py-4">
        <Link href="/" className="font-serif text-xl font-bold text-maroon-800 sm:text-2xl">
          Kalvettu
        </Link>
        <nav className="hidden items-center gap-4 text-sm sm:flex">
          <Link href="/pricing" className="text-stone-600 hover:text-maroon-700">
            Pricing
          </Link>
          <AuthSignLink className="text-stone-600 hover:text-maroon-700" />
          <Link
            href="/setup"
            className="rounded-lg bg-maroon-700 px-4 py-2 text-white hover:bg-maroon-800"
          >
            Get started
          </Link>
        </nav>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700 hover:bg-white sm:hidden"
          aria-expanded={menuOpen}
          aria-controls="kalvettu-home-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span aria-hidden className="flex flex-col gap-1">
            <span className="block h-0.5 w-4 bg-current" />
            <span className="block h-0.5 w-4 bg-current" />
            <span className="block h-0.5 w-4 bg-current" />
          </span>
          Menu
        </button>
      </div>
      {menuOpen && (
        <div
          id="kalvettu-home-nav"
          className="border-t border-stone-200 px-4 py-3 sm:hidden"
        >
          <nav className="flex flex-col gap-1 text-sm">
            <Link
              href="/pricing"
              className="rounded-lg px-3 py-2.5 text-stone-700 hover:bg-maroon-50"
              onClick={() => setMenuOpen(false)}
            >
              Pricing
            </Link>
            <AuthSignLink
              className="rounded-lg px-3 py-2.5 text-stone-700 hover:bg-maroon-50"
              onNavigate={() => setMenuOpen(false)}
            />
            <Link
              href="/setup"
              className="rounded-lg bg-maroon-700 px-3 py-2.5 text-center font-medium text-white hover:bg-maroon-800"
              onClick={() => setMenuOpen(false)}
            >
              Get started
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

export function LeafDivider() {
  return (
    <div className="my-8 flex items-center gap-3">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent to-gold-300" />
      <span className="text-gold-500">✦</span>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent to-gold-300" />
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 px-4 py-8 text-center text-sm text-stone-500">
      <p>Kalvettu — A digital memory book for Tamil heritage</p>
      <p className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Link href="/pricing" className="text-maroon-700 underline">
          Pricing
        </Link>
        <span aria-hidden>·</span>
        <a
          href="https://tamilmarabu.com"
          className="text-maroon-700 underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          Tamil Marabu
        </a>
      </p>
    </footer>
  );
}

export function DashboardNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  /** Mobile drawer open */
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** Desktop sidebar expanded (vs collapsed rail) */
  const [desktopExpanded, setDesktopExpanded] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.auth
      .me()
      .then((me) => {
        if (!cancelled) {
          setEmail(me.email);
          setIsOwner(Boolean(me.isOwner));
        }
      })
      .catch(() => {
        if (!cancelled) setEmail(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_KEY);
      if (saved === "0") setDesktopExpanded(false);
      if (saved === "1") setDesktopExpanded(true);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  function toggleDesktopExpanded() {
    setDesktopExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const links = [
    { href: "/dashboard", label: "Overview", short: "Home" },
    { href: "/dashboard/memorials", label: "Memorials", short: "Mem" },
    { href: "/dashboard/memorials/new", label: "Create New", short: "New" },
    { href: "/dashboard/admins", label: "Admins", short: "Adm" },
    {
      href: "/dashboard/hymn-library",
      label: "Hymn pool",
      short: "Hym",
    },
    { href: "/dashboard/change-password", label: "Change password", short: "Pwd" },
  ];

  function NavLinks({ onNavigate, compact }: { onNavigate?: () => void; compact?: boolean }) {
    return (
      <nav className="space-y-1">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            title={l.label}
            className={`block rounded-lg text-sm text-stone-600 hover:bg-maroon-50 hover:text-maroon-800 ${
              compact ? "px-2 py-2.5 text-center text-xs font-medium" : "px-3 py-2.5"
            }`}
            onClick={onNavigate}
          >
            {compact ? l.short : l.label}
          </Link>
        ))}
      </nav>
    );
  }

  function AccountBlock({ onNavigate }: { onNavigate?: () => void }) {
    return (
      <div className="mt-auto border-t border-stone-200 pt-4">
        {email ? (
          <>
            <p className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
              Signed in
            </p>
            <p className="mt-1 break-all text-sm font-medium text-maroon-800" title={email}>
              {email}
            </p>
            {isOwner && <p className="mt-0.5 text-xs text-stone-500">Owner</p>}
          </>
        ) : (
          <p className="text-xs text-stone-400">Loading account…</p>
        )}
        <button
          type="button"
          className="mt-3 text-sm text-stone-600 underline hover:text-maroon-800"
          onClick={() => {
            onNavigate?.();
            clearAuth();
            router.push("/login");
          }}
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Mobile top bar — Menu on the left expands the left drawer */}
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-stone-200 bg-cream-50 px-3 py-3 lg:hidden">
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:border-maroon-300 hover:text-maroon-800"
          aria-expanded={drawerOpen}
          aria-controls="dashboard-side-menu"
          onClick={() => setDrawerOpen((o) => !o)}
        >
          <span aria-hidden className="flex flex-col gap-1">
            <span className="block h-0.5 w-4 bg-current" />
            <span className="block h-0.5 w-4 bg-current" />
            <span className="block h-0.5 w-4 bg-current" />
          </span>
          Menu
        </button>
        <Link href="/dashboard" className="min-w-0 truncate font-serif text-lg font-bold text-maroon-800">
          Kalvettu
        </Link>
      </div>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-900/40 lg:hidden"
          aria-hidden
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Mobile expandable left menu */}
      <aside
        id="dashboard-side-menu"
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,88vw)] flex-col border-r border-stone-200 bg-cream-50 p-4 shadow-xl transition-transform duration-200 ease-out lg:hidden ${
          drawerOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-hidden={!drawerOpen}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="font-serif text-xl font-bold text-maroon-800"
            onClick={() => setDrawerOpen(false)}
          >
            Kalvettu
          </Link>
          <button
            type="button"
            className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm text-stone-600 hover:bg-white"
            onClick={() => setDrawerOpen(false)}
          >
            Close
          </button>
        </div>
        <NavLinks onNavigate={() => setDrawerOpen(false)} />
        <AccountBlock onNavigate={() => setDrawerOpen(false)} />
      </aside>

      {/* Desktop left sidebar — expand / collapse */}
      <aside
        className={`relative hidden shrink-0 flex-col border-r border-stone-200 bg-cream-50 transition-[width] duration-200 ease-out lg:flex ${
          desktopExpanded ? "w-64 p-4" : "w-16 items-center px-2 py-4"
        }`}
      >
        <div
          className={`mb-4 flex items-center ${
            desktopExpanded ? "justify-between gap-2" : "flex-col gap-3"
          }`}
        >
          {desktopExpanded ? (
            <Link href="/dashboard" className="font-serif text-xl font-bold text-maroon-800">
              Kalvettu
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className="font-serif text-sm font-bold text-maroon-800"
              title="Kalvettu"
            >
              K
            </Link>
          )}
          <button
            type="button"
            onClick={toggleDesktopExpanded}
            className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs font-medium text-stone-600 hover:border-maroon-300 hover:text-maroon-800"
            aria-expanded={desktopExpanded}
            title={desktopExpanded ? "Collapse menu" : "Expand menu"}
          >
            {desktopExpanded ? "‹" : "›"}
          </button>
        </div>
        <NavLinks compact={!desktopExpanded} />
        {desktopExpanded ? (
          <AccountBlock />
        ) : (
          <div className="mt-auto pt-4">
            <button
              type="button"
              className="w-full rounded-lg px-1 py-2 text-[10px] text-stone-500 underline hover:text-maroon-800"
              onClick={() => {
                clearAuth();
                router.push("/login");
              }}
              title="Sign out"
            >
              Out
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
