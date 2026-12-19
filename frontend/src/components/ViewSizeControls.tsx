"use client";

type Props = {
  label: string;
  scale: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (next: number) => void;
  className?: string;
  tone?: "light" | "dark";
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
}

/** Family-tree style − / % / + controls for reading or image size. */
export function ViewSizeControls({
  label,
  scale,
  min = 0.8,
  max = 1.8,
  step = 0.1,
  onChange,
  className = "",
  tone = "light",
}: Props) {
  const pct = Math.round(scale * 100);
  const dark = tone === "dark";
  const btn = dark
    ? "rounded border border-white/25 bg-white/15 px-2.5 py-1.5 text-sm font-medium leading-none text-white hover:bg-white/25 disabled:opacity-40"
    : "rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium leading-none text-stone-700 hover:bg-stone-50 disabled:opacity-40";
  const pctBtn = dark
    ? "min-w-[2.8rem] rounded border border-white/20 bg-white/10 px-1.5 py-1.5 text-center text-xs tabular-nums text-white hover:bg-white/20"
    : "min-w-[2.6rem] rounded border border-stone-200 bg-stone-50 px-1.5 py-1 text-center text-[10px] tabular-nums text-stone-600 hover:bg-stone-100";
  const labelClass = dark
    ? "mr-1 text-xs font-medium uppercase tracking-wide text-white/80"
    : "mr-1 text-xs font-medium uppercase tracking-wide text-stone-500";
  return (
    <div
      className={`no-print inline-flex items-center gap-1 ${className}`}
      aria-label={label}
    >
      <span className={labelClass}>{label}</span>
      <button
        type="button"
        onClick={() => onChange(clamp(scale - step, min, max))}
        disabled={scale <= min}
        className={btn}
        title="Smaller"
        aria-label={`${label}: smaller`}
      >
        −
      </button>
      <button
        type="button"
        onClick={() => onChange(1)}
        className={pctBtn}
        title="Reset to 100%"
      >
        {pct}%
      </button>
      <button
        type="button"
        onClick={() => onChange(clamp(scale + step, min, max))}
        disabled={scale >= max}
        className={btn}
        title="Bigger"
        aria-label={`${label}: bigger`}
      >
        +
      </button>
    </div>
  );
}
