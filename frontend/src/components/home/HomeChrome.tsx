"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthHomeLink, AuthSignLink } from "@/components/AuthNav";
import { SHOW_EVENTS_ON_PUBLIC_MEMORIAL } from "@/lib/memorial-sections";
import { api } from "@/lib/api";
import { memorialHasFeature } from "@/lib/plans";
import type { Memorial } from "@/lib/types";

const homeNavLinks = [
  { href: "https://tamilmarabu.com/#mission", label: "Mission" },
  { href: "https://tamilmarabu.com/rituals", label: "Rituals" },
  { href: "https://tamilmarabu.com/#explore", label: "Heritage" },
  { href: "https://tamilmarabu.com/#roadmap", label: "Roadmap" },
];

type SiteHeaderProps = {
  /** When set, show memorial-specific links in the nav */
  memorialSlug?: string;
  memorialName?: string;
};

export function SiteHeader({ memorialSlug, memorialName }: SiteHeaderProps = {}) {
  const onMemorial = Boolean(memorialSlug);
  const [menuOpen, setMenuOpen] = useState(false);
  const [memorialAccess, setMemorialAccess] = useState<Memorial | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [memorialSlug]);

  useEffect(() => {
    if (!memorialSlug) {
      setMemorialAccess(null);
      return;
    }
    let cancelled = false;
    api.memorials
      .getPublic(memorialSlug)
      .then((memorial) => {
        if (!cancelled) setMemorialAccess(memorial);
      })
      .catch(() => {
        if (!cancelled) setMemorialAccess(null);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialSlug]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const memorialLinks = memorialSlug
    ? [
        { href: `/memorial/${memorialSlug}/biography`, label: "Biography" },
        { href: `/memorial/${memorialSlug}#family`, label: "Family" },
        ...(memorialHasFeature(memorialAccess, "photoGallery")
          ? [{ href: `/memorial/${memorialSlug}#media`, label: "Media" }]
          : []),
        ...(SHOW_EVENTS_ON_PUBLIC_MEMORIAL &&
        memorialHasFeature(memorialAccess, "events")
          ? [
              {
                href: `/memorial/${memorialSlug}#events`,
                label: "Events",
              },
            ]
          : []),
        { href: `/memorial/${memorialSlug}#tributes`, label: "Tributes" },
        { href: `/memorial/${memorialSlug}#care`, label: "Care" },
        { href: `/memorial/${memorialSlug}?view=book`, label: "Book view", scroll: false },
        { href: `/memorial/${memorialSlug}/contribute`, label: "Share memory" },
        ...(memorialHasFeature(memorialAccess, "tributeMediaFull")
          ? [
              {
                href: `/memorial/${memorialSlug}/contribute?voice=1`,
                label: "Voice memory",
              },
            ]
          : []),
      ]
    : [];

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200/80 bg-cream-50/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:py-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="shrink-0 font-serif text-lg font-bold text-maroon-800 sm:text-xl"
          >
            TamilMarabu
          </Link>
          {onMemorial && memorialName && (
            <>
              <span className="hidden text-stone-300 sm:inline" aria-hidden>
                /
              </span>
              <Link
                href={`/memorial/${memorialSlug}`}
                className="hidden truncate font-serif text-sm text-maroon-700 hover:underline sm:inline max-w-[12rem] md:max-w-xs"
              >
                {memorialName}
              </Link>
            </>
          )}
        </div>

        <nav
          className="hidden items-center gap-5 text-sm lg:flex"
          aria-label="Main navigation"
        >
          <AuthHomeLink className="text-stone-600 transition hover:text-maroon-700" />
          {!onMemorial &&
            homeNavLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-stone-600 transition hover:text-maroon-700"
              >
                {l.label}
              </Link>
            ))}
          {onMemorial &&
            memorialLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                scroll={l.scroll}
                className="text-stone-600 transition hover:text-maroon-700"
              >
                {l.label}
              </Link>
            ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 text-sm">
          <AuthSignLink className="hidden text-stone-600 hover:text-maroon-700 sm:inline" />
          {!onMemorial && (
            <Link
              href="/#explore"
              className="hidden rounded-lg bg-maroon-700 px-3 py-1.5 font-medium text-white hover:bg-maroon-800 sm:inline-block"
            >
              Explore
            </Link>
          )}
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg border border-stone-300 px-3 py-2 text-stone-700 hover:bg-white lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
            {menuOpen ? (
              <span aria-hidden className="text-lg leading-none">
                ✕
              </span>
            ) : (
              <span aria-hidden className="flex flex-col gap-1">
                <span className="block h-0.5 w-5 bg-stone-700" />
                <span className="block h-0.5 w-5 bg-stone-700" />
                <span className="block h-0.5 w-5 bg-stone-700" />
              </span>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-nav"
          className="border-t border-stone-200 bg-cream-50 px-4 py-3 lg:hidden"
        >
          {onMemorial && memorialName && (
            <p className="mb-2 truncate font-serif text-sm text-maroon-800">{memorialName}</p>
          )}
          <nav className="flex flex-col gap-1 text-sm" aria-label="Mobile navigation">
            <AuthHomeLink
              className="rounded-lg px-3 py-2.5 text-stone-700 hover:bg-maroon-50"
              onNavigate={() => setMenuOpen(false)}
            />
            {!onMemorial &&
              homeNavLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-lg px-3 py-2.5 text-stone-700 hover:bg-maroon-50"
                  onClick={() => setMenuOpen(false)}
                >
                  {l.label}
                </Link>
              ))}
            {onMemorial &&
              memorialLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  scroll={l.scroll}
                  className="rounded-lg px-3 py-2.5 text-stone-700 hover:bg-maroon-50"
                  onClick={() => setMenuOpen(false)}
                >
                  {l.label}
                </Link>
              ))}
            <div className="mt-2 border-t border-stone-200 pt-2">
              <AuthSignLink
                className="block rounded-lg px-3 py-2.5 text-stone-700 hover:bg-maroon-50"
                onNavigate={() => setMenuOpen(false)}
              />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

/** @deprecated Use SiteHeader — kept for homepage */
export const HomeNavbar = SiteHeader;

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-maroon-900 px-4 py-12 text-cream-100">
      <div className="mx-auto max-w-4xl">
        <div className="grid gap-8 text-center sm:grid-cols-3 sm:text-left">
          <div className="sm:col-span-1">
            <Link href="/" className="font-serif text-xl font-bold text-white hover:underline">
              TamilMarabu
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-cream-200">
              Preserving Tamil heritage across generations.
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-gold-400">
              Explore
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/#explore" className="text-cream-200 hover:text-white">
                  Tamil Heritage
                </Link>
              </li>
              <li>
                <Link href="/#roadmap" className="text-cream-200 hover:text-white">
                  Coming Soon
                </Link>
              </li>
              <li>
                <Link
                  href="https://kalvettu.tamilmarabu.com/login"
                  className="text-cream-200 hover:text-white"
                >
                  Kalvettu — Sign in
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-gold-400">
              Kalvettu
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="https://kalvettu.tamilmarabu.com/login"
                  className="text-cream-200 hover:text-white"
                >
                  Admin login
                </Link>
              </li>
              <li>
                <Link
                  href="https://kalvettu.tamilmarabu.com/setup"
                  className="text-cream-200 hover:text-white"
                >
                  Create account
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="mt-10 border-t border-maroon-800 pt-8 text-center text-xs text-stone-400">
          © 2026 TamilMarabu. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

/** @deprecated Use SiteFooter */
export const HomeFooter = SiteFooter;

export function PatternDivider() {
  return (
    <div className="pattern-divider my-12 flex items-center justify-center gap-4 px-4" aria-hidden>
      <span className="h-px w-24 bg-gradient-to-r from-transparent to-gold-400/60" />
      <span className="font-serif text-gold-500">❋</span>
      <span className="h-px w-24 bg-gradient-to-l from-transparent to-gold-400/60" />
    </div>
  );
}
