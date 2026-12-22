"use client";

import type { ReactNode } from "react";
import {
  PLANS,
  PUBLIC_PLAN_ORDER,
  type PlanId,
} from "@/lib/plans";

type PlanPackageCardsProps = {
  selectedId?: PlanId | null;
  currentId?: PlanId | null;
  highlightLimit?: number;
  compact?: boolean;
  onSelect?: (plan: PlanId) => void;
  actions?: Partial<Record<PlanId, ReactNode>>;
};

export function PlanPackageCards({
  selectedId,
  currentId,
  highlightLimit = 4,
  compact = false,
  onSelect,
  actions,
}: PlanPackageCardsProps) {
  const extraIds = [selectedId, currentId].filter(
    (id): id is PlanId => Boolean(id) && !PUBLIC_PLAN_ORDER.includes(id as PlanId)
  );
  const visiblePlans = extraIds.length
    ? [...PUBLIC_PLAN_ORDER, ...extraIds.filter((id, i) => extraIds.indexOf(id) === i)]
    : PUBLIC_PLAN_ORDER;

  return (
    <div
      className={
        compact ? "grid gap-3 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-3"
      }
      role={onSelect ? "radiogroup" : undefined}
      aria-label={onSelect ? "Memorial package" : undefined}
    >
      {visiblePlans.map((id) => {
        const p = PLANS[id];
        const selected = selectedId === id;
        const current = currentId === id;
        const disabled = Boolean(p.comingSoon) || !p.active;
        const interactive = Boolean(onSelect) && !disabled;
        const className = `relative flex h-full flex-col rounded-xl border p-4 text-left transition ${
          disabled
            ? "cursor-not-allowed border-stone-200 bg-stone-50 opacity-80"
            : selected
              ? "border-maroon-600 bg-maroon-50 ring-2 ring-maroon-600/30"
              : "border-stone-200 bg-white hover:border-maroon-300"
        }`;

        const body = (
          <>
            {p.recommended && !disabled && (
              <span className="absolute -top-2 right-3 rounded-full bg-maroon-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                Recommended
              </span>
            )}
            {current && (
              <span className="absolute -top-2 left-3 rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                Current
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
              {p.highlights.slice(0, highlightLimit).map((h) => (
                <li key={h} className="flex gap-1.5">
                  <span className="text-maroon-700" aria-hidden>
                    ✓
                  </span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
            {actions?.[id] ? (
              <div className="mt-4">{actions[id]}</div>
            ) : null}
          </>
        );

        if (interactive) {
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onSelect?.(id)}
              className={className}
            >
              {body}
            </button>
          );
        }

        return (
          <article key={id} className={className}>
            {body}
          </article>
        );
      })}
    </div>
  );
}
