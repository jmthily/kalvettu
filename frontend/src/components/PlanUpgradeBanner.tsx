"use client";

import Link from "next/link";
import {
  featureRequiresPlan,
  featuresIncludePlanFeature,
  getPlan,
  memorialHasFeature,
  type PlanFeature,
} from "@/lib/plans";

export function PlanUpgradeBanner({
  memorialId,
  plan,
  feature,
  title,
  features,
  planStatus,
  grandfathered,
}: {
  memorialId: string;
  plan?: string | null;
  feature: PlanFeature;
  title?: string;
  features?: string[] | null;
  planStatus?: string | null;
  grandfathered?: boolean | null;
}) {
  const allowed = Array.isArray(features)
    ? featuresIncludePlanFeature(features, feature)
    : memorialHasFeature({ plan, planStatus, grandfathered }, feature);
  if (allowed) return null;
  const needed = getPlan(featureRequiresPlan(feature));
  const current = getPlan(
    planStatus === "pending_payment" && plan && plan !== "free" ? "free" : plan
  );

  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <p className="font-medium">
        {title ?? "This feature needs a higher plan"}
      </p>
      <p className="mt-1 text-amber-900/90">
        Your memorial is on <strong>{current.name}</strong>. Upgrade to{" "}
        <strong>{needed.name}</strong> ({needed.priceLabelOneTime}) to unlock this.
      </p>
      <Link
        href={`/dashboard/memorials/${memorialId}/billing`}
        className="mt-2 inline-block text-sm font-medium text-maroon-800 underline"
      >
        View billing &amp; upgrades →
      </Link>
    </div>
  );
}
