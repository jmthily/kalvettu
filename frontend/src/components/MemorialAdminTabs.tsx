"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { featuresIncludePlanFeature, type PlanFeature } from "@/lib/plans";

type TabKey =
  | "edit"
  | "biography"
  | "family"
  | "events"
  | "tributes"
  | "care"
  | "visits"
  | "photos"
  | "print"
  | "history"
  | "billing";

const tabs: {
  key: TabKey;
  label: string;
  path: (id: string) => string;
  feature?: PlanFeature;
}[] = [
  { key: "edit", label: "Edit", path: (id) => `/dashboard/memorials/${id}/edit` },
  {
    key: "biography",
    label: "Biography",
    path: (id) => `/dashboard/memorials/${id}/biography`,
  },
  { key: "family", label: "Family", path: (id) => `/dashboard/memorials/${id}/family` },
  {
    key: "events",
    label: "Events",
    path: (id) => `/dashboard/memorials/${id}/events`,
    feature: "events",
  },
  { key: "tributes", label: "Tributes", path: (id) => `/dashboard/memorials/${id}/tributes` },
  { key: "care", label: "Care", path: (id) => `/dashboard/memorials/${id}/care` },
  {
    key: "visits",
    label: "Visits & memory",
    path: (id) => `/dashboard/memorials/${id}/visits`,
  },
  {
    key: "photos",
    label: "Media",
    path: (id) => `/dashboard/memorials/${id}/photos`,
    feature: "photoGallery",
  },
  {
    key: "print",
    label: "Kalvettu generator",
    path: (id) => `/dashboard/memorials/${id}/print`,
    feature: "kalvettuBook",
  },
  {
    key: "history",
    label: "History",
    path: (id) => `/dashboard/memorials/${id}/history`,
    feature: "history",
  },
  {
    key: "billing",
    label: "Billing",
    path: (id) => `/dashboard/memorials/${id}/billing`,
  },
];

export function MemorialAdminTabs({
  memorialId,
  active,
  placeholder = false,
  plan,
}: {
  memorialId?: string;
  active: TabKey;
  /** Placeholder mode for pages before a memorial ID exists (e.g. create flow). */
  placeholder?: boolean;
  /** Memorial plan — locks Events / Kalvettu / History for lower tiers. */
  plan?: string | null;
}) {
  const [resolvedPlan, setResolvedPlan] = useState<string | null | undefined>(
    plan
  );
  const [entitlementFeatures, setEntitlementFeatures] = useState<string[] | null>(
    null
  );

  useEffect(() => {
    if (plan !== undefined) {
      setResolvedPlan(plan);
      return;
    }
    if (!memorialId || placeholder) return;
    let cancelled = false;
    api.memorials
      .get(memorialId)
      .then((m) => {
        if (!cancelled) setResolvedPlan(m.plan ?? null);
      })
      .catch(() => {
        if (!cancelled) setResolvedPlan(null);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialId, placeholder, plan]);

  useEffect(() => {
    if (!memorialId || placeholder) return;
    let cancelled = false;
    api.billing
      .entitlements(memorialId)
      .then((ent) => {
        if (cancelled) return;
        const features = Array.isArray(ent.features)
          ? (ent.features as string[])
          : [];
        setEntitlementFeatures(features);
      })
      .catch(() => {
        if (!cancelled) setEntitlementFeatures([]);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialId, placeholder]);

  const tabClass = (isActive: boolean, enabled: boolean) => {
    if (!enabled) {
      return isActive
        ? "shrink-0 rounded-lg bg-maroon-100 px-2.5 py-1.5 text-xs font-medium text-maroon-800 sm:px-3 sm:text-sm"
        : "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-400 sm:px-3 sm:text-sm";
    }
    return isActive
      ? "shrink-0 rounded-lg bg-maroon-700 px-2.5 py-1.5 text-xs font-medium text-white sm:px-3 sm:text-sm"
      : "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 sm:px-3 sm:text-sm";
  };

  return (
    <div className="-mx-1 mb-6 overflow-x-auto">
      <div className="flex w-max min-w-full flex-nowrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white p-2 sm:gap-2">
        {tabs.map((tab) => {
          const isActive = tab.key === active;
          const entitlementUnlocked =
            entitlementFeatures !== null &&
            ((tab.feature
              ? featuresIncludePlanFeature(entitlementFeatures, tab.feature)
              : false) ||
              (tab.key === "events" &&
                featuresIncludePlanFeature(entitlementFeatures, "events")) ||
              (tab.key === "photos" &&
                (featuresIncludePlanFeature(
                  entitlementFeatures,
                  "photoGallery"
                ) ||
                  entitlementFeatures.includes("tributeAudioVideo"))));
          const locked =
            Boolean(tab.feature) &&
            (entitlementFeatures === null || !entitlementUnlocked);
          if (placeholder || !memorialId) {
            return (
              <span
                key={tab.key}
                className={tabClass(isActive, false)}
                aria-disabled="true"
              >
                {tab.label}
              </span>
            );
          }
          if (locked) {
            return (
              <Link
                key={tab.key}
                href={`/dashboard/memorials/${memorialId}/billing`}
                className={tabClass(false, false)}
                title="Upgrade plan to unlock"
              >
                {tab.label} 🔒
              </Link>
            );
          }
          return (
            <Link
              key={tab.key}
              href={tab.path(memorialId)}
              className={tabClass(isActive, true)}
              aria-current={isActive ? "page" : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
