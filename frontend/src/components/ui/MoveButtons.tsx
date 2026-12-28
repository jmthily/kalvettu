export function MoveButtons({
  label,
  index,
  count,
  onMove,
  disabled = false,
  direction = "column",
  upText = "↑",
  downText = "↓",
  upAriaLabel,
  downAriaLabel,
  buttonClassName = "rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30",
  className,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
  disabled?: boolean;
  direction?: "column" | "row";
  upText?: string;
  downText?: string;
  upAriaLabel?: string;
  downAriaLabel?: string;
  buttonClassName?: string;
  className?: string;
}) {
  return (
    <div
      className={
        className ??
        (direction === "row"
          ? "flex items-center gap-1"
          : "flex shrink-0 flex-col gap-0.5")
      }
    >
      <button
        type="button"
        aria-label={upAriaLabel ?? `Move ${label} up`}
        disabled={disabled || index === 0}
        onClick={() => onMove(-1)}
        className={buttonClassName}
      >
        {upText}
      </button>
      <button
        type="button"
        aria-label={downAriaLabel ?? `Move ${label} down`}
        disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}
        className={buttonClassName}
      >
        {downText}
      </button>
    </div>
  );
}
