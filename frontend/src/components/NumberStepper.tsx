"use client";

/** Compact typed value + − / + controls (replaces range sliders in Kalvettu admin). */
export function NumberStepper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
  className = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
  className?: string;
}) {
  const decimals = (() => {
    const s = String(step);
    return s.includes(".") ? (s.split(".")[1]?.length ?? 0) : 0;
  })();

  function clamp(n: number) {
    const rounded =
      decimals > 0
        ? Number((Math.round(n / step) * step).toFixed(decimals))
        : Math.round(n / step) * step;
    return Math.min(max, Math.max(min, rounded));
  }

  function commitRaw(raw: string) {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    onChange(clamp(parsed));
  }

  const display =
    decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value);

  return (
    <label className={`flex flex-col gap-0.5 ${className}`}>
      <span className="text-[10px] text-stone-500">
        {label}
        {suffix ? ` (${suffix})` : ""}
      </span>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - step))}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={display}
          onChange={(e) => commitRaw(e.target.value)}
          onBlur={(e) => commitRaw(e.target.value)}
          className="h-7 min-w-0 flex-1 rounded border border-stone-300 bg-white px-1.5 text-center text-xs text-stone-800 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + step))}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>
    </label>
  );
}
