"use client";

import {
  PLANS,
  PLAN_ORDER,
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
  billingInterval,
  onPlanChange,
  onPaymentMethodChange,
  onBillingIntervalChange,
  compact = false,
}: Props) {
  const methods = paymentMethodsForPlan(plan);
  const showInterval = plan !== "free";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg text-maroon-800">Choose your plan</h3>
          <p className="mt-1 text-sm text-stone-600">
            Features unlock based on the plan you select. You can upgrade later
            from Edit Memorial.
          </p>
        </div>
        <div
          className="inline-flex rounded-lg border border-maroon-200 bg-maroon-50/80 p-0.5 text-sm"
          role="group"
          aria-label="Billing period"
        >
          <button
            type="button"
            onClick={() => onBillingIntervalChange("annual")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              billingInterval === "annual"
                ? "bg-maroon-700 text-white"
                : "text-maroon-900 hover:bg-maroon-100"
            }`}
          >
            Annual
          </button>
          <button
            type="button"
            onClick={() => onBillingIntervalChange("one_time")}
            className={`rounded-md px-3 py-1.5 font-medium ${
              billingInterval === "one_time"
                ? "bg-maroon-700 text-white"
                : "text-maroon-900 hover:bg-maroon-100"
            }`}
          >
            One-time
          </button>
        </div>
      </div>

      <p className="text-xs text-stone-500">
        {billingInterval === "annual"
          ? "Annual plans renew each year until you cancel. Pay once a year for ongoing hosting."
          : "One-time plans include a fixed hosting period (usually 10 years) with no automatic renewal."}
      </p>

      <div
        className={
          compact
            ? "grid gap-3 sm:grid-cols-2"
            : "grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        }
      >
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          const selected = plan === id;
          const disabled = Boolean(p.comingSoon);
          const priceLabel =
            id === "free"
              ? p.priceLabelOneTime
              : billingInterval === "annual"
                ? p.priceLabelAnnual
                : p.priceLabelOneTime;
          const billingNote =
            id === "free"
              ? p.billingNoteOneTime
              : billingInterval === "annual"
                ? p.billingNoteAnnual
                : p.billingNoteOneTime;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (disabled) return;
                onPlanChange(id);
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
              {disabled && (
                <span className="absolute -top-2 right-3 rounded-full bg-stone-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Coming soon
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
                {priceLabel}
              </span>
              <span className="text-[11px] text-stone-500">{billingNote}</span>
              {id !== "free" && (
                <span className="mt-1 text-[10px] text-stone-400">
                  {billingInterval === "annual"
                    ? `Or ${p.priceLabelOneTime} once`
                    : `Or ${p.priceLabelAnnual}`}
                </span>
              )}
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

      {showInterval && (
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h4 className="text-sm font-medium text-stone-800">
            How will you pay for {PLANS[plan].name}?
          </h4>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onBillingIntervalChange("annual")}
              className={`rounded-lg border p-3 text-left ${
                billingInterval === "annual"
                  ? "border-maroon-600 bg-maroon-50 ring-1 ring-maroon-600/20"
                  : "border-stone-200 hover:border-maroon-300"
              }`}
            >
              <span className="block text-sm font-medium text-stone-900">
                Once a year · {PLANS[plan].priceLabelAnnual}
              </span>
              <span className="mt-0.5 block text-xs text-stone-500">
                Renews annually until cancelled. Access continues for each paid
                year.
              </span>
            </button>
            <button
              type="button"
              onClick={() => onBillingIntervalChange("one_time")}
              className={`rounded-lg border p-3 text-left ${
                billingInterval === "one_time"
                  ? "border-maroon-600 bg-maroon-50 ring-1 ring-maroon-600/20"
                  : "border-stone-200 hover:border-maroon-300"
              }`}
            >
              <span className="block text-sm font-medium text-stone-900">
                One-time · {PLANS[plan].priceLabelOneTime}
              </span>
              <span className="mt-0.5 block text-xs text-stone-500">
                {PLANS[plan].billingNoteOneTime}
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-stone-200 bg-cream-50/80 p-4">
        <h4 className="text-sm font-medium text-stone-800">Payment method</h4>
        <div className="mt-3 space-y-2">
          {methods.map((m) => {
            const selected = paymentMethod === m.id;
            return (
              <label
                key={m.id}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
                  selected
                    ? "border-maroon-500 bg-white"
                    : "border-stone-200 bg-white/70 hover:border-stone-300"
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  className="mt-1"
                  checked={selected}
                  onChange={() => onPaymentMethodChange(m.id)}
                />
                <span>
                  <span className="block text-sm font-medium text-stone-800">
                    {m.label}
                  </span>
                  <span className="block text-xs text-stone-500">
                    {m.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
