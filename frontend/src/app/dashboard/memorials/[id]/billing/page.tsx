"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanPicker } from "@/components/PlanPicker";
import {
  getPlan,
  isBillingInterval,
  isPlanId,
  planPriceLabel,
  resolvePlanId,
  type BillingInterval,
  type PaymentMethod,
  type PlanId,
} from "@/lib/plans";
import {
  featuresFromCataloguePlans,
  packageFeaturesFor,
  previewStandaloneForPackage,
  standaloneFeaturesFor,
} from "@/lib/standalone-coverage";
import type { Memorial } from "@/lib/types";
import {
  PackageUpgradeRecommendation,
  type PackageRecommendationPayload,
} from "@/components/PackageUpgradeRecommendation";

type StandaloneOption = {
  productId: string;
  nameEn: string;
  priceMinor: number;
  active: boolean;
  comingSoon?: boolean;
  priceFrom?: boolean;
  quoteOnly?: boolean;
  features: string[];
};

type UpgradeOption = {
  toPlan: PlanId;
  listPriceMinor: number;
  creditMinor: number;
  amountMinor: number;
  creditMode: string;
  hostingExpiresAtProposed: string;
  currency: string;
};

type ActivePurchase = {
  purchaseId: string;
  productId: string;
  kind: string;
  packageId?: string;
  expiresAt?: string | null;
  source?: string;
  features?: string[];
};

type StandaloneCoverage = {
  productId: string;
  nameEn: string;
  priceMinor: number;
  included: boolean;
  payable: boolean;
  reason: string;
};

type EntitlementsPayload = {
  planId: PlanId;
  planStatus: string;
  catalogueVersion: string;
  billingModel?: string;
  hostingStatus: string;
  hostingActivatedAt?: string;
  hostingExpiresAt?: string;
  grandfathered: boolean;
  limits: {
    storageBytes: number;
    galleryPhotos: number;
    familyTreeMembers: number;
    extraAdmins: number;
    memorialSlots: number;
  };
  features: string[];
  availableUpgrades: PlanId[];
  upgradeOptions?: UpgradeOption[];
  activeAddOns?: ActivePurchase[];
  activePurchases?: ActivePurchase[];
  snapshot?: {
    source?: string;
    priceMinor?: number;
    hostingYears?: number;
  };
  standaloneCoverage?: StandaloneCoverage[];
};

function formatUsd(minor: number): string {
  if (minor === 0) return "USD 0";
  const major = minor / 100;
  return `USD ${major % 1 === 0 ? major.toFixed(0) : major.toFixed(2)}`;
}

function formatBytes(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb % 1 === 0 ? gb.toFixed(0) : gb.toFixed(1)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function daysRemaining(iso?: string): string {
  if (!iso) return "—";
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return "—";
  if (ms < 0) return "Expired";
  const days = Math.ceil(ms / (24 * 60 * 60 * 1000));
  if (days > 365) {
    const years = Math.floor(days / 365);
    const rem = days % 365;
    return `${years}y ${rem}d`;
  }
  return `${days} days`;
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === "free" ||
    value === "stripe" ||
    value === "bank_transfer" ||
    value === "card_manual"
  );
}

function standaloneIsPurchased(
  productId: string,
  coverage: StandaloneCoverage | undefined,
  purchases: ActivePurchase[]
): boolean {
  if (coverage?.reason === "already_purchased") return true;
  return purchases.some((item) => item.productId === productId);
}

export default function MemorialBillingPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [ent, setEnt] = useState<EntitlementsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quoteBusy, setQuoteBusy] = useState<string | null>(null);
  const [lastQuote, setLastQuote] = useState<Record<string, unknown> | null>(
    null
  );
  const [message, setMessage] = useState<string | null>(null);
  const [standalones, setStandalones] = useState<StandaloneOption[]>([]);
  const [assistance, setAssistance] = useState<StandaloneOption[]>([]);
  const [selectedStandaloneIds, setSelectedStandaloneIds] = useState<string[]>(
    []
  );
  const [recommendation, setRecommendation] =
    useState<PackageRecommendationPayload | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutNote, setCheckoutNote] = useState<string | null>(null);
  const [catalogueFeatures, setCatalogueFeatures] = useState<
    Partial<Record<PlanId, string[]>>
  >({});
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("kalvettu");
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>("one_time");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("stripe");
  const [planSaving, setPlanSaving] = useState(false);
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    Promise.all([
      api.memorials.get(id),
      api.billing.entitlements(id) as Promise<EntitlementsPayload>,
    ])
      .then(([m, e]) => {
        setMemorial(m);
        setEnt(e);
        const nextPlan = resolvePlanId(e.planId ?? m.plan, {
          grandfather: !m.plan,
        });
        setSelectedPlan(nextPlan);
        setBillingInterval(
          isBillingInterval(m.billingInterval) ? m.billingInterval : "one_time"
        );
        setPaymentMethod(
          isPaymentMethod(m.paymentMethod)
            ? m.paymentMethod
            : nextPlan === "free"
              ? "free"
              : "stripe"
        );
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load billing")
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const checkout = new URLSearchParams(window.location.search).get("checkout");
    if (checkout === "success") {
      setMessage(
        "Payment received. Stripe is confirming the purchase — this page will refresh in a moment."
      );
      const timer = window.setTimeout(() => load(), 2500);
      return () => window.clearTimeout(timer);
    }
    if (checkout === "cancel") {
      setMessage("Stripe Checkout was cancelled. No payment was taken.");
    }
  }, [load]);

  useEffect(() => {
    api.billing
      .catalogue()
      .then((cat) => {
        setCatalogueFeatures(featuresFromCataloguePlans(cat.plans));
        const items = (cat.standalones ?? [])
          .map((s) => {
            const productId = String(s.productId ?? "");
            const features = Array.isArray(s.features)
              ? s.features.map((item) => String(item))
              : standaloneFeaturesFor(productId);
            return {
              productId,
              nameEn: String(s.nameEn ?? s.productId ?? ""),
              priceMinor: Number(
                (s.prices as { oneTime?: { priceMinor?: number } } | undefined)
                  ?.oneTime?.priceMinor ?? 0
              ),
              active: Boolean(s.active),
              comingSoon: Boolean(s.comingSoon),
              priceFrom: Boolean(s.priceFrom),
              quoteOnly: Boolean(s.quoteOnly),
              features,
            };
          })
          .filter((s) => s.productId && (s.active || s.comingSoon));
        setStandalones(items.filter((s) => !s.productId.startsWith("assisted_")));
        setAssistance(items.filter((s) => s.productId.startsWith("assisted_")));
      })
      .catch(() => setStandalones([]));
  }, []);

  const savedPlanId = resolvePlanId(ent?.planId ?? memorial?.plan, {
    grandfather: !memorial?.plan,
  });
  const selectedPlanDef = getPlan(selectedPlan);
  const planUnsaved = selectedPlan !== savedPlanId;
  const selectedPackageFeatures = packageFeaturesFor(
    selectedPlan,
    catalogueFeatures
  );

  const coverageById = useMemo(
    () =>
      new Map(
        (ent?.standaloneCoverage ?? []).map((item) => [item.productId, item])
      ),
    [ent?.standaloneCoverage]
  );
  const purchases = useMemo(
    () => ent?.activeAddOns ?? ent?.activePurchases ?? [],
    [ent?.activeAddOns, ent?.activePurchases]
  );

  const previewById = useMemo(() => {
    const next = new Map<
      string,
      ReturnType<typeof previewStandaloneForPackage>
    >();
    for (const item of standalones) {
      const coverage = coverageById.get(item.productId);
      next.set(
        item.productId,
        previewStandaloneForPackage({
          productId: item.productId,
          features: item.features,
          selectedPackageFeatures,
          alreadyPurchased: standaloneIsPurchased(
            item.productId,
            coverage,
            purchases
          ),
          active: item.active,
          comingSoon: item.comingSoon,
          quoteOnly: item.quoteOnly,
        })
      );
    }
    return next;
  }, [
    standalones,
    coverageById,
    selectedPackageFeatures,
    purchases,
  ]);

  useEffect(() => {
    setSelectedStandaloneIds((prev) => {
      const next = prev.filter(
        (productId) => previewById.get(productId)?.payable
      );
      if (
        next.length === prev.length &&
        next.every((productId, index) => productId === prev[index])
      ) {
        return prev;
      }
      return next;
    });
  }, [previewById]);

  useEffect(() => {
    if (!id) return;
    const productIds =
      selectedStandaloneIds.length > 0
        ? selectedStandaloneIds
        : (ent?.activeAddOns ?? []).map((a) => a.productId);
    if (productIds.length === 0) {
      setRecommendation(null);
      return;
    }
    let cancelled = false;
    api.billing
      .recommendPackageForMemorial(id, { productIds })
      .then((result) => {
        if (!cancelled) setRecommendation(result);
      })
      .catch(() => {
        if (!cancelled) setRecommendation(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id, selectedStandaloneIds, ent?.activeAddOns]);

  async function startCheckout(body: {
    kind: "package" | "standalone" | "upgrade";
    planId?: string;
    billingInterval?: "annual" | "one_time";
    productIds?: string[];
    quoteId?: string;
  }) {
    const result = await api.billing.createCheckout(id, body);
    if (result.activated) {
      setPlanMessage("Package updated.");
      load();
      return;
    }
    if (!result.checkoutUrl) {
      throw new Error("Stripe did not return a checkout page");
    }
    window.location.href = result.checkoutUrl;
  }

  async function handleSavePlan() {
    setPlanSaving(true);
    setPlanMessage(null);
    setError(null);
    try {
      if (selectedPlan === "free") {
        const updated = await api.memorials.update(id, {
          plan: "free",
          planStatus: "active",
          paymentMethod: "free",
        });
        setMemorial(updated);
        setPlanMessage("Remembrance saved and active.");
        load();
        return;
      }
      if (
        memorial?.plan === selectedPlan &&
        memorial?.planStatus === "active"
      ) {
        setPlanMessage(
          `${getPlan(selectedPlan).name} is already active on this memorial.`
        );
        return;
      }
      await startCheckout({
        kind: "package",
        planId: selectedPlan,
        billingInterval,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Stripe checkout");
    } finally {
      setPlanSaving(false);
    }
  }

  function selectRecommendedPackage() {
    const packageId = recommendation?.recommendation?.packageId;
    if (!isPlanId(packageId) || packageId === "legacy") return;
    setSelectedPlan(packageId);
    setBillingInterval("one_time");
    setPaymentMethod(packageId === "free" ? "free" : "stripe");
    document.getElementById("packages")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function requestQuote(toPlan: PlanId) {
    setQuoteBusy(toPlan);
    setMessage(null);
    setLastQuote(null);
    try {
      const quote = await api.billing.createUpgradeQuote(id, toPlan);
      setLastQuote(quote);
      const quoteId = String(quote.quoteId ?? "");
      if (!quoteId) {
        throw new Error("Upgrade quote did not return an id");
      }
      await startCheckout({ kind: "upgrade", quoteId, planId: toPlan });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start upgrade checkout");
    } finally {
      setQuoteBusy(null);
    }
  }

  if (!memorial && !error) {
    return <p className="p-6 text-stone-500">Loading billing…</p>;
  }

  const planDef = getPlan(ent?.planId ?? memorial?.plan);
  const usedBytes = memorial?.storageBytesUsed ?? 0;

  async function prepareStandalonePayment() {
    if (selectedStandaloneIds.length === 0) return;
    if (planUnsaved) {
      setCheckoutNote(
        "Save the selected package first. Add-on payment uses the saved memorial package."
      );
      return;
    }
    setCheckoutBusy(true);
    setCheckoutNote(null);
    setError(null);
    try {
      const preview = await api.billing.prepareStandaloneCheckout(id, {
        productIds: selectedStandaloneIds,
      });
      setSelectedStandaloneIds(preview.payable.map((item) => item.productId));
      if (preview.payable.length === 0) {
        setCheckoutNote(
          "Those services are already included in this memorial package, so there is nothing to pay."
        );
        return;
      }
      const blockedNote =
        preview.blocked.length > 0
          ? ` ${preview.blocked.length} selected service${
              preview.blocked.length === 1 ? " is" : "s are"
            } already included and ${
              preview.blocked.length === 1 ? "was" : "were"
            } removed.`
          : "";
      setCheckoutNote(
        `Pay ${formatUsd(preview.payableTotalMinor)} for ${preview.payable
          .map((item) => item.nameEn)
          .join(", ")}.${blockedNote} Continue to Stripe Checkout.`
      );
      await startCheckout({
        kind: "standalone",
        productIds: preview.payable.map((item) => item.productId),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not prepare standalone payment"
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <MemorialAdminTabs
        memorialId={id}
        active="billing"
        plan={memorial?.plan ?? ent?.planId}
      />

      <SectionTitle
        title="Billing & hosting"
        subtitle={`${memorial?.fullName ?? "Memorial"} — package, payment, hosting period, usage, and upgrades. Visitors never see this.`}
      />

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {memorial?.planStatus === "pending_payment" && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-medium">Payment pending</p>
          <p className="mt-1">
            Your <strong>{getPlan(memorial.plan).name}</strong> package is
            waiting for Stripe payment. Features unlock after Stripe confirms
            the payment.
          </p>
        </div>
      )}

      {ent && (
        <div className="space-y-4">
          <section className="rounded-xl border border-stone-200 bg-white p-4">
            <h2 className="font-serif text-lg text-maroon-800">
              Current package
            </h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-stone-500">Plan</dt>
                <dd className="font-medium text-stone-900">
                  {planDef.name}
                  {ent.grandfathered ? " · grandfathered" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Status</dt>
                <dd className="font-medium text-stone-900">
                  {ent.planStatus?.replace(/_/g, " ") ?? "—"} · hosting{" "}
                  {ent.hostingStatus}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Activated</dt>
                <dd>{formatDate(ent.hostingActivatedAt)}</dd>
              </div>
              <div>
                <dt className="text-stone-500">Expires</dt>
                <dd>
                  {formatDate(ent.hostingExpiresAt)}{" "}
                  <span className="text-stone-500">
                    ({daysRemaining(ent.hostingExpiresAt)} left)
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Catalogue</dt>
                <dd>{ent.catalogueVersion}</dd>
              </div>
              <div>
                <dt className="text-stone-500">Billing model</dt>
                <dd>
                  {(ent.billingModel ?? "—").replace(/_/g, " ")}
                  {ent.snapshot?.source
                    ? ` · ${ent.snapshot.source.replace(/_/g, " ")}`
                    : ""}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {(ent.planId === "free" ||
                (ent.availableUpgrades ?? []).includes("family")) && (
                <a
                  href="#packages"
                  className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
                >
                  Add Family · USD 49 · 10 years
                </a>
              )}
              <a
                href="#packages"
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1.5 text-xs font-medium text-maroon-900 hover:bg-maroon-100"
              >
                Choose a package
              </a>
              <Link
                href="/pricing"
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                View public pricing
              </Link>
            </div>
          </section>

          <section
            id="packages"
            className="scroll-mt-20 rounded-xl border border-maroon-200 bg-white p-4"
          >
            <h2 className="font-serif text-lg text-maroon-800">
              Plan &amp; payment
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Choose Remembrance, Family, or Kalvettu. Standalone services below
              update to show what the selected package includes.
            </p>
            <div className="mt-4">
              <PlanPicker
                plan={selectedPlan}
                paymentMethod={paymentMethod}
                billingInterval={billingInterval}
                onPlanChange={setSelectedPlan}
                onPaymentMethodChange={setPaymentMethod}
                onBillingIntervalChange={setBillingInterval}
                currentId={savedPlanId}
              />
            </div>
            {selectedPlan !== "free" && (
              <div className="mt-4 rounded-lg border border-stone-200 bg-cream-50/80 p-3 text-xs text-stone-700">
                <p className="font-medium text-stone-800">
                  Pay {planPriceLabel(selectedPlan, billingInterval)} with Stripe
                </p>
                <p className="mt-1">
                  Checkout opens on Stripe. Features unlock after Stripe
                  confirms the payment.
                </p>
              </div>
            )}
            {planUnsaved && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                Showing add-on coverage for {selectedPlanDef.name}. Save the
                plan to apply this package to the memorial.
              </p>
            )}
            {planMessage && (
              <p className="mt-3 text-sm text-emerald-800">{planMessage}</p>
            )}
            <button
              type="button"
              disabled={planSaving}
              onClick={() => void handleSavePlan()}
              className="mt-4 rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {planSaving
                ? selectedPlan === "free"
                  ? "Saving plan…"
                  : "Opening Stripe…"
                : selectedPlan === "free"
                  ? "Save plan"
                  : "Pay with Stripe"}
            </button>
          </section>

          <section className="rounded-xl border border-stone-200 bg-white p-4">
            <h2 className="font-serif text-lg text-maroon-800">
              Limits & usage
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Storage metering of S3 originals lands in a later build — bytes
              shown are from the memorial record when available.
            </p>
            <ul className="mt-3 space-y-2 text-sm text-stone-800">
              <li>
                Storage: {formatBytes(usedBytes)} used ·{" "}
                {formatBytes(ent.limits.storageBytes)} included
              </li>
              <li>
                Gallery photos: up to {ent.limits.galleryPhotos.toLocaleString()}
              </li>
              <li>
                Family tree: up to{" "}
                {ent.limits.familyTreeMembers.toLocaleString()} members
              </li>
              <li>Extra admins: {ent.limits.extraAdmins}</li>
              <li>Memorial slots: {ent.limits.memorialSlots}</li>
            </ul>
          </section>

          {(ent.activeAddOns?.length ?? 0) > 0 && (
            <section className="rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="font-serif text-lg text-maroon-800">
                Active standalone services
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-stone-800">
                {ent.activeAddOns!.map((a) => (
                  <li key={a.purchaseId}>
                    {a.productId}
                    {a.expiresAt
                      ? ` · expires ${formatDate(a.expiresAt)}`
                      : " · no expiry"}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-xl border border-stone-200 bg-white p-4">
            <h2 className="font-serif text-lg text-maroon-800">
              Standalone services
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Each add-on shows whether {selectedPlanDef.name} includes it.
              Select only the services this package does not already have. Extra
              storage can still be added.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {standalones.map((s) => {
                const preview = previewById.get(s.productId);
                const includedInPackage = Boolean(
                  preview?.includedInSelectedPackage
                );
                const alreadyPurchased = Boolean(preview?.alreadyPurchased);
                const included = includedInPackage || alreadyPurchased;
                const selectable = Boolean(preview?.payable);
                const checked = selectedStandaloneIds.includes(s.productId);
                const coverageNote = includedInPackage
                  ? `Included in ${selectedPlanDef.name} · no extra charge`
                  : alreadyPurchased
                    ? "Already purchased · no extra charge"
                    : s.quoteOnly
                      ? `Not included in ${selectedPlanDef.name} · Quotation`
                      : `Not included in ${selectedPlanDef.name} · ${
                          s.priceFrom ? "from " : ""
                        }${formatUsd(s.priceMinor)}`;
                return (
                  <li key={s.productId}>
                    <label
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                        included
                          ? "border-emerald-200 bg-emerald-50/70"
                          : checked
                            ? "border-maroon-500 bg-maroon-50"
                            : "border-stone-200"
                      } ${selectable ? "cursor-pointer" : "opacity-70"}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={included ? false : checked}
                        disabled={!selectable}
                        onChange={() => {
                          if (!selectable) return;
                          setSelectedStandaloneIds((prev) =>
                            prev.includes(s.productId)
                              ? prev.filter((pid) => pid !== s.productId)
                              : [...prev, s.productId]
                          );
                        }}
                      />
                      <span>
                        <span className="font-medium text-stone-900">
                          {s.nameEn}
                        </span>
                        <span className="mt-0.5 block text-xs text-stone-500">
                          {coverageNote ??
                            (s.quoteOnly
                              ? "Quotation"
                              : `${s.priceFrom ? "from " : ""}${formatUsd(s.priceMinor)}`)}
                          {s.comingSoon ? " · coming soon" : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={
                  checkoutBusy ||
                  selectedStandaloneIds.length === 0 ||
                  planUnsaved
                }
                onClick={() => void prepareStandalonePayment()}
                className="rounded-lg bg-maroon-700 px-3 py-2 text-xs font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
              >
                {checkoutBusy ? "Opening Stripe…" : "Pay for selected services"}
              </button>
              <p className="text-xs text-stone-500">
                {planUnsaved
                  ? "Save the selected package before paying for add-ons."
                  : "Included services are removed before payment."}
              </p>
            </div>
            {checkoutNote && (
              <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                {checkoutNote}
              </p>
            )}
            <PackageUpgradeRecommendation
              result={recommendation}
              onChoose={selectRecommendedPackage}
              chooseLabel="Choose this package"
            />
          </section>

          {assistance.length > 0 && (
            <section className="rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="font-serif text-lg text-maroon-800">
                Personalised assistance
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Professional help creating memorials, books and videos, from USD
                29.99. These services are coming soon.
              </p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {assistance.map((s) => (
                  <li
                    key={s.productId}
                    className="rounded-lg border border-stone-200 px-3 py-2 text-sm opacity-80"
                  >
                    <span className="font-medium text-stone-900">{s.nameEn}</span>
                    <span className="mt-0.5 block text-xs text-stone-500">
                      from {formatUsd(s.priceMinor)}
                      {s.comingSoon ? " · coming soon" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-xl border border-stone-200 bg-white p-4">
            <h2 className="font-serif text-lg text-maroon-800">
              Available upgrades
            </h2>
            {(!ent.upgradeOptions || ent.upgradeOptions.length === 0) && (
              <p className="mt-2 text-sm text-stone-600">
                You are on the highest available package
                {ent.planId === "kalvettu"
                  ? " (Legacy is coming soon)."
                  : "."}
              </p>
            )}
            <div className="mt-3 space-y-3">
              {(ent.upgradeOptions ?? []).map((opt) => (
                <div
                  key={opt.toPlan}
                  className="flex flex-col gap-2 rounded-lg border border-stone-200 bg-cream-50/50 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-maroon-900">
                      Upgrade to {getPlan(opt.toPlan).name}
                    </p>
                    <p className="text-sm text-stone-600">
                      Additional {formatUsd(opt.amountMinor)} · new hosting end{" "}
                      {formatDate(opt.hostingExpiresAtProposed)}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Credit noted: {formatUsd(opt.creditMinor)} (
                      {opt.creditMode.replace(/_/g, " ")})
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={quoteBusy === opt.toPlan}
                    onClick={() => void requestQuote(opt.toPlan)}
                    className="rounded-lg bg-maroon-700 px-3 py-2 text-xs font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
                  >
                    {quoteBusy === opt.toPlan
                      ? "Creating…"
                      : "Pay upgrade with Stripe"}
                  </button>
                </div>
              ))}
            </div>
            {lastQuote && (
              <pre className="mt-3 overflow-x-auto rounded-lg bg-stone-900 p-3 text-[11px] text-stone-100">
                {JSON.stringify(lastQuote, null, 2)}
              </pre>
            )}
          </section>

          <section className="rounded-xl border border-dashed border-stone-300 bg-stone-50/80 p-4 text-sm text-stone-600">
            <h2 className="font-medium text-stone-800">Coming in later builds</h2>
            <ul className="mt-2 list-inside list-disc space-y-1">
              <li>Payment history / receipts</li>
              <li>Hosting extensions &amp; storage add-ons</li>
              <li>Accurate S3 storage metering</li>
              <li>Memorial ZIP data export</li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
