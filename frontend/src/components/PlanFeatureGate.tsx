"use client";

import { planHasFeature, type PlanFeature } from "@/lib/plans";
import { PlanUpgradeBanner } from "@/components/PlanUpgradeBanner";

export function PlanFeatureGate({
  memorialId,
  plan,
  ready = true,
  feature,
  title,
  children,
}: {
  memorialId: string;
  plan?: string | null;
  ready?: boolean;
  feature: PlanFeature;
  title?: string;
  children: React.ReactNode;
}) {
  if (!ready) return null;
  if (!planHasFeature(plan, feature)) {
    return (
      <PlanUpgradeBanner
        memorialId={memorialId}
        plan={plan}
        feature={feature}
        title={title}
      />
    );
  }
  return <>{children}</>;
}
