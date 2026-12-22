"use client";

import { PlanPackageCards } from "@/components/PlanPackageCards";
import {
  paymentMethodsForPlan,
  type BillingInterval,
  type PaymentMethod,
  type PlanId,
} from "@/lib/plans";

type Props = {
  plan: PlanId;
  paymentMethod: PaymentMethod;
  billingInterval: BillingInterval;
  onPlanChange: (plan: PlanId) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onBillingIntervalChange: (interval: BillingInterval) => void;
  currentId?: PlanId | null;
  /** Compact layout for upgrade panels */
  compact?: boolean;
};

export function PlanPicker({
  plan,
  paymentMethod,
  billingInterval: _billingInterval,
  onPlanChange,
  onPaymentMethodChange,
  onBillingIntervalChange,
  currentId,
  compact = false,
}: Props) {
  const methods = paymentMethodsForPlan(plan);
  const showPayment = plan !== "free";

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-serif text-lg text-maroon-800">Choose your plan</h3>
        <p className="mt-1 text-sm text-stone-600">
          Free, Family USD 49, or Kalvettu USD 99 for 10 years. You can upgrade
          later from Billing.
        </p>
      </div>

      <p className="text-xs text-stone-500">
        Paid packages are one-time for 10 years of hosting, with no automatic
        renewal.
      </p>

      <PlanPackageCards
        selectedId={plan}
        currentId={currentId}
        compact={compact}
        highlightLimit={compact ? 4 : 6}
        onSelect={(id) => {
          onPlanChange(id);
          onBillingIntervalChange("one_time");
          onPaymentMethodChange(id === "free" ? "free" : "bank_transfer");
        }}
      />

      {showPayment && (
        <div className="rounded-xl border border-stone-200 bg-cream-50/80 p-4">
          <h4 className="text-sm font-medium text-stone-800">Payment method</h4>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {methods.map((method) => (
              <button
                key={method.id}
                type="button"
                onClick={() => onPaymentMethodChange(method.id)}
                className={`rounded-lg border p-3 text-left ${
                  paymentMethod === method.id
                    ? "border-maroon-600 bg-maroon-50 ring-1 ring-maroon-600/20"
                    : "border-stone-200 hover:border-maroon-300"
                }`}
              >
                <span className="block text-sm font-medium text-stone-900">
                  {method.label}
                </span>
                <span className="mt-0.5 block text-xs text-stone-500">
                  {method.description}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
