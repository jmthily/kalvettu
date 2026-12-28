"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { featuresIncludePlanFeature, type PlanFeature } from "@/lib/plans";
import { PlanUpgradeBanner } from "@/components/PlanUpgradeBanner";

export function PlanFeatureGate({
  memorialId,
  plan,
  ready = true,
  feature,
  title,
  unlocked,
  children,
}: {
  memorialId: string;
  plan?: string | null;
  ready?: boolean;
  feature: PlanFeature;
  title?: string;
  /** When set, entitlement purchases can unlock a feature the plan itself lacks. */
  unlocked?: boolean;
  children: React.ReactNode;
}) {
  const [features, setFeatures] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.billing
      .entitlements(memorialId)
      .then((ent) => {
        if (cancelled) return;
        setFeatures(
          Array.isArray(ent.features) ? (ent.features as string[]) : []
        );
      })
      .catch(() => {
        if (!cancelled) setFeatures([]);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialId]);

  if (!ready || features === null) return null;
  const allowed =
    Boolean(unlocked) || featuresIncludePlanFeature(features, feature);
  if (!allowed) {
    return (
      <PlanUpgradeBanner
        memorialId={memorialId}
        plan={plan}
        feature={feature}
        title={title}
        features={features}
      />
    );
  }
  return <>{children}</>;
}
