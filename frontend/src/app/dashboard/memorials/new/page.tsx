"use client";

import { useEffect, useState } from "react";
import type { AdminAccount } from "@/lib/types";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { FormInput, TextAreaInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanPicker } from "@/components/PlanPicker";
import {
  getPlan,
  planPriceLabel,
  type BillingInterval,
  type PaymentMethod,
  type PlanId,
} from "@/lib/plans";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function NewMemorialPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"details" | "plan">("details");
  const [plan, setPlan] = useState<PlanId>("kalvettu");
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>("one_time");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("stripe");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [me, setMe] = useState<AdminAccount | null>(null);

  useEffect(() => {
    void api.auth.me().then(setMe).catch(() => setMe(null));
  }, []);

  const selectedPlan = getPlan(plan);
  const priceLabel = planPriceLabel(selectedPlan, billingInterval);

  async function handleDetails(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const fullName = String(fd.get("full_name") || "").trim();
    if (!fullName) {
      setError("Full name is required.");
      return;
    }
    setError(null);
    setDraft({
      full_name: fullName,
      tamil_name: String(fd.get("tamil_name") || ""),
      known_as: String(fd.get("known_as") || ""),
      village: String(fd.get("village") || ""),
      date_of_birth: String(fd.get("date_of_birth") || ""),
      date_of_passing: String(fd.get("date_of_passing") || ""),
      biography: String(fd.get("biography") || ""),
      primary_admin_email: String(fd.get("primary_admin_email") || ""),
    });
    setStep("plan");
  }

  async function handleCreate() {
    setLoading(true);
    setError(null);
    try {
      const paid = plan !== "free";
      const memorial = await api.memorials.create({
        fullName: draft.full_name,
        tamilName: draft.tamil_name || undefined,
        knownAs: draft.known_as || undefined,
        village: draft.village || undefined,
        dateOfBirth: draft.date_of_birth || undefined,
        dateOfPassing: draft.date_of_passing || undefined,
        biography: draft.biography || undefined,
        primaryAdminEmail: draft.primary_admin_email?.trim() || undefined,
        privacyLevel: "public",
        plan,
        planStatus: paid ? "pending_payment" : "active",
        paymentMethod: paid ? "stripe" : "free",
        billingInterval: paid ? billingInterval : undefined,
      });

      if (paid) {
        const checkout = await api.billing.createCheckout(memorial.memorialId, {
          kind: "package",
          planId: plan,
          billingInterval,
        });
        if (checkout.checkoutUrl) {
          window.location.href = checkout.checkoutUrl;
          return;
        }
        router.push(
          `/dashboard/memorials/${memorial.memorialId}/billing?payment=pending#packages`
        );
      } else {
        router.push(`/dashboard/memorials/${memorial.memorialId}/edit`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create memorial");
      setLoading(false);
    }
  }

  return (
    <DashboardShell>
      <MemorialAdminTabs active="edit" placeholder />
      <SectionTitle
        title="Create a Memorial"
        subtitle={
          step === "details"
            ? "Honour a loved one — then choose your plan"
            : "Select a plan and payment option"
        }
      />

      {step === "details" ? (
        <form
          onSubmit={(e) => void handleDetails(e)}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <FormInput label="Full name" name="full_name" required />
          <FormInput label="Tamil name" name="tamil_name" />
          <FormInput label="Known as" name="known_as" />
          <FormInput label="Village" name="village" />
          <FormInput label="Date of birth" name="date_of_birth" type="date" />
          <FormInput label="Date of passing" name="date_of_passing" type="date" />
          <TextAreaInput label="Biography" name="biography" rows={6} />
          {me?.isOwner ? (
            <FormInput
              label="Family owner admin email (optional)"
              name="primary_admin_email"
              type="email"
              placeholder="Hand off dashboard access when you create the memorial"
            />
          ) : null}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-maroon-700 py-2.5 text-white hover:bg-maroon-800"
          >
            Continue to plan &amp; payment →
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
            <p className="mb-4 text-sm text-stone-600">
              Creating memorial for{" "}
              <span className="font-medium text-maroon-900">
                {draft.full_name}
              </span>
              .{" "}
              <button
                type="button"
                onClick={() => setStep("details")}
                className="underline"
              >
                Edit details
              </button>
            </p>
            <PlanPicker
              plan={plan}
              paymentMethod={paymentMethod}
              billingInterval={billingInterval}
              onPlanChange={setPlan}
              onPaymentMethodChange={setPaymentMethod}
              onBillingIntervalChange={setBillingInterval}
            />
          </div>

          {plan !== "free" && (
            <div className="rounded-xl border border-maroon-200 bg-maroon-50/40 p-4 text-sm text-stone-800">
              <p className="font-medium text-maroon-900">
                Pay {priceLabel} with Stripe
              </p>
              <p className="mt-2 text-xs text-stone-600">
                After the memorial is created, Stripe Checkout opens.{" "}
                <strong>{selectedPlan.name}</strong> features unlock after Stripe
                confirms the payment.
              </p>
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setStep("details")}
              disabled={loading}
              className="rounded-lg border border-stone-300 px-4 py-2.5 text-sm text-stone-700"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleCreate()}
              className="rounded-lg bg-maroon-700 px-5 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {loading
                ? "Creating…"
                : plan === "free"
                  ? "Create Remembrance memorial"
                  : `Create and pay with Stripe (${priceLabel})`}
            </button>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
