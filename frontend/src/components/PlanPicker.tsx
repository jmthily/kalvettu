"use client";

import {
  PLANS,
  PUBLIC_PLAN_ORDER,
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
  compact = false,
}: Props) {
  const methods = paymentMethodsForPlan(plan);
  const showPayment = plan !== "free";
  const visiblePlans = PUBLIC_PLAN_ORDER.includes(plan)
    ? PUBLIC_PLAN_ORDER
    : [...PUBLIC_PLAN_ORDER, plan];

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-serif text-lg text-maroon-800">Choose your plan</h3>
        <p className="mt-1 text-sm text-stone-600">
          Free, Family USD 49, or Kalvettu USD 99 for 10 years. You can upgrade
          later from Edit Memorial.
        </p>
      </div>

      <p className="text-xs text-stone-500">
        Paid packages are one-time for 10 years of hosting, with no automatic
        renewal.
      </p>

      <div
        className={
          compact
            ? "grid gap-3 sm:grid-cols-2"
            : "grid gap-3 sm:grid-cols-3"
        }
      >
        {visiblePlans.map((id) => {
          const p = PLANS[id];
          const selected = plan === id;
          const disabled = Boolean(p.comingSoon) || !p.active;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (disabled) return;
                onPlanChange(id);
                onBillingIntervalChange("one_time");
                onPaymentMethodChange(id === "free" ? "free" : "bank_transfer");
              }}
              className={`relative flex h-full flex-col rounded-xl border p-4 text-left transition ${
                disabled
                  ? "cursor-not-allowed border-stone-200 bg-stone-50 opacity-80"
                  : selected
                    ? "border-maroon-600 bg-maroon-50 ring-2 ring-maroon-600/30"
                    : "border-stone-200 bg-white hover:border-maroon-300"
              }`}
            >
              {p.recommended && !disabled && (
                <span className="absolute -top-2 right-3 rounded-full bg-maroon-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Recommended
                </span>
              )}
              <span className="font-serif text-base text-maroon-900">
                {p.name}
                {p.nameTa ? (
                  <span
                    className="ml-1 text-sm font-normal text-stone-500"
                    lang="ta"
                  >
                    · {p.nameTa}
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 text-xs text-stone-500">{p.tagline}</span>
              <span className="mt-3 font-serif text-xl text-stone-900">
                {p.priceLabelOneTime}
              </span>
              <span className="text-[11px] text-stone-500">
                {p.billingNoteOneTime}
              </span>
              <ul className="mt-3 space-y-1 text-xs text-stone-700">
                {p.highlights.slice(0, compact ? 4 : 6).map((h) => (
                  <li key={h} className="flex gap-1.5">
                    <span className="text-maroon-700" aria-hidden>
                      ✓
                    </span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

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
