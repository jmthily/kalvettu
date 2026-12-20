"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { bankPaymentDetails, getPlan, type PlanId } from "@/lib/plans";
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

  const load = useCallback(() => {
    setError(null);
    Promise.all([
      api.memorials.get(id),
      api.billing.entitlements(id) as Promise<EntitlementsPayload>,
    ])
      .then(([m, e]) => {
        setMemorial(m);
        setEnt(e);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load billing")
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.billing
      .catalogue()
      .then((cat) => {
        const items = (cat.standalones ?? [])
          .map((s) => ({
            productId: String(s.productId ?? ""),
            nameEn: String(s.nameEn ?? s.productId ?? ""),
            priceMinor: Number(
              (s.prices as { oneTime?: { priceMinor?: number } } | undefined)
                ?.oneTime?.priceMinor ?? 0
            ),
            active: Boolean(s.active),
            comingSoon: Boolean(s.comingSoon),
            priceFrom: Boolean(s.priceFrom),
            quoteOnly: Boolean(s.quoteOnly),
          }))
          .filter((s) => s.productId && (s.active || s.comingSoon));
        setStandalones(items.filter((s) => !s.productId.startsWith("assisted_")));
        setAssistance(items.filter((s) => s.productId.startsWith("assisted_")));
      })
      .catch(() => setStandalones([]));
  }, []);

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

  async function requestQuote(toPlan: PlanId) {
    setQuoteBusy(toPlan);
    setMessage(null);
    setLastQuote(null);
    try {
      const quote = await api.billing.createUpgradeQuote(id, toPlan);
      setLastQuote(quote);
      setMessage(
        `Upgrade quote to ${getPlan(toPlan).name}: ${formatUsd(
          Number(quote.amountMinor ?? 0)
        )} due (valid 1 hour). Stripe Checkout is not live yet — use Save plan on Edit Memorial or bank transfer for now.`
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create quote");
    } finally {
      setQuoteBusy(null);
    }
  }

  if (!memorial && !error) {
    return <p className="p-6 text-stone-500">Loading billing…</p>;
  }

  const planDef = getPlan(ent?.planId ?? memorial?.plan);
  const usedBytes = memorial?.storageBytesUsed ?? 0;
  const coverageById = new Map(
    (ent?.standaloneCoverage ?? []).map((item) => [item.productId, item])
  );

  async function prepareStandalonePayment() {
    if (selectedStandaloneIds.length === 0) return;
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
      const bank = bankPaymentDetails();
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
          .join(", ")}.${blockedNote} Bank / PayID: ${bank.bankName} · BSB ${bank.bsb} · Acc ${bank.account} · PayID ${bank.payId}. Stripe Checkout is not live yet.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not prepare standalone payment"
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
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
        subtitle={`${memorial?.fullName ?? "Memorial"} — package, hosting period, usage, and upgrades. Visitors never see this.`}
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
                <Link
                  href={`/dashboard/memorials/${id}/edit#plan`}
                  className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
                >
                  Add Family · USD 49 · 10 years
                </Link>
              )}
              <Link
                href={`/dashboard/memorials/${id}/edit#plan`}
                className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1.5 text-xs font-medium text-maroon-900 hover:bg-maroon-100"
              >
                Change plan on Edit Memorial
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                View public pricing
              </Link>
            </div>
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
              Select only the services this memorial does not already have. If
              Family or Kalvettu already includes a service, it cannot be bought
              again. Extra storage can still be added.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {standalones.map((s) => {
                const coverage = coverageById.get(s.productId);
                const included = Boolean(coverage?.included);
                const selectable =
                  s.active && !s.comingSoon && coverage?.payable !== false && !included;
                const checked = selectedStandaloneIds.includes(s.productId);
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
                          {included
                            ? coverage?.reason === "already_purchased"
                              ? "Already purchased · no extra charge"
                              : `Included in ${planDef.name} · no extra charge`
                            : s.quoteOnly
                              ? "Quotation"
                              : `${s.priceFrom ? "from " : ""}${formatUsd(s.priceMinor)}`}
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
                disabled={checkoutBusy || selectedStandaloneIds.length === 0}
                onClick={() => void prepareStandalonePayment()}
                className="rounded-lg bg-maroon-700 px-3 py-2 text-xs font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
              >
                {checkoutBusy ? "Checking…" : "Pay for selected services"}
              </button>
              <p className="text-xs text-stone-500">
                Included services are removed before payment.
              </p>
            </div>
            {checkoutNote && (
              <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                {checkoutNote}
              </p>
            )}
            <PackageUpgradeRecommendation
              result={recommendation}
              chooseHref={`/dashboard/memorials/${id}/edit#plan`}
              chooseLabel="Change plan on Edit Memorial"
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
                      : "Get upgrade quote"}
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
              <li>Stripe Checkout &amp; payment history / receipts</li>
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
