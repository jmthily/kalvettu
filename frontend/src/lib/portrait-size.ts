/** Admin-selectable memorial portrait diameter presets. */
export const PORTRAIT_SIZE_OPTIONS = [
  { value: "sm", label: "Small (8 cm)", cm: 8 },
  { value: "md", label: "Medium (12 cm)", cm: 12 },
  { value: "lg", label: "Large (16 cm)", cm: 16 },
  { value: "xl", label: "Half A3 (21 cm)", cm: 21 },
] as const;

export type PortraitSize = (typeof PORTRAIT_SIZE_OPTIONS)[number]["value"];

export const DEFAULT_PORTRAIT_SIZE: PortraitSize = "xl";

export function normalizePortraitSize(
  raw?: string | null
): PortraitSize {
  const match = PORTRAIT_SIZE_OPTIONS.find((o) => o.value === raw);
  return match?.value ?? DEFAULT_PORTRAIT_SIZE;
}

export function portraitSizeCm(size?: string | null): number {
  const normalized = normalizePortraitSize(size);
  return (
    PORTRAIT_SIZE_OPTIONS.find((o) => o.value === normalized)?.cm ??
    PORTRAIT_SIZE_OPTIONS.find((o) => o.value === DEFAULT_PORTRAIT_SIZE)!.cm
  );
}
