"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { FormInput, TextAreaInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { PlanPicker } from "@/components/PlanPicker";
import {
  bankPaymentDetails,
  getPlan,
  planPriceLabel,
  type BillingInterval,
  type PaymentMethod,
  type PlanId,
} from "@/lib/plans";

export default function NewMemorialPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"details" | "plan">("details");
  const [plan, setPlan] = useState<PlanId>("kalvettu");
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>("one_time");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("bank_transfer");
  const [draft, setDraft] = useState<Record<string, string>>({});

  const bank = useMemo(() => bankPaymentDetails(), []);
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
      life_history: String(fd.get("life_history") || ""),
    });
    setStep("plan");
  }

  async function handleCreate() {
    setLoading(true);
    setError(null);
    try {
      const planStatus =
        plan === "free" || paymentMethod === "free"
          ? "active"
          : paymentMethod === "bank_transfer"
            ? "pending_payment"
            : "pending_payment";

      const memorial = await api.memorials.create({
        fullName: draft.full_name,
        tamilName: draft.tamil_name || undefined,
        knownAs: draft.known_as || undefined,
        village: draft.village || undefined,
        dateOfBirth: draft.date_of_birth || undefined,
        dateOfPassing: draft.date_of_passing || undefined,
        biography: draft.biography || undefined,
        lifeHistory: draft.life_history || undefined,
        privacyLevel: "public",
        plan,
        planStatus,
        paymentMethod: plan === "free" ? "free" : paymentMethod,
        billingInterval: plan === "free" ? undefined : billingInterval,
      });

      if (planStatus === "pending_payment") {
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
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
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
          className="mx-auto max-w-lg space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <FormInput label="Full name" name="full_name" required />
          <FormInput label="Tamil name" name="tamil_name" />
          <FormInput label="Known as" name="known_as" />
          <FormInput label="Village" name="village" />
          <FormInput label="Date of birth" name="date_of_birth" type="date" />
          <FormInput label="Date of passing" name="date_of_passing" type="date" />
          <TextAreaInput label="Biography" name="biography" rows={4} />
          <TextAreaInput label="Life history" name="life_history" rows={6} />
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

          {plan !== "free" && paymentMethod === "bank_transfer" && (
            <div className="rounded-xl border border-maroon-200 bg-maroon-50/40 p-4 text-sm text-stone-800">
              <p className="font-medium text-maroon-900">
                Bank transfer details ({priceLabel}
                {billingInterval === "annual" ? " / year" : " once"})
              </p>
              <dl className="mt-2 grid gap-1 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-stone-500">Bank</dt>
                  <dd>{bank.bankName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">BSB</dt>
                  <dd>{bank.bsb}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Account</dt>
                  <dd>{bank.account}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">PayID</dt>
                  <dd>{bank.payId}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-stone-500">Reference</dt>
                  <dd>
                    {bank.referencePrefix}-{draft.full_name.replace(/\s+/g, "").slice(0, 18)}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-stone-600">
                Features for <strong>{selectedPlan.name}</strong> (
                {billingInterval === "annual" ? "annual" : "one-time"}) unlock as
                soon as you create the memorial. Payment status stays
                &quot;pending&quot; until we confirm the transfer.
              </p>
            </div>
          )}

          {plan !== "free" && paymentMethod === "card_manual" && (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
              After create, we&apos;ll treat payment as pending and email/invoice a card link.
              Online Stripe checkout can be wired next without changing plan entitlements.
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
                  : `Create with ${selectedPlan.name} (${priceLabel})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
