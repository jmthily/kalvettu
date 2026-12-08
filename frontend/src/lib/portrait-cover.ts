/** Public memorial cover / portrait presentation options. */

export type PortraitShape = "circle" | "square";
export type PortraitGesturePlacement = "around" | "tray";
export type PortraitBackdrop = "maroon" | "black";

export const PORTRAIT_SHAPE_OPTIONS = [
  {
    value: "circle" as const,
    label: "Circle",
    hint: "Classic round memorial photo",
  },
  {
    value: "square" as const,
    label: "Square frame",
    hint: "Rectangular gold frame with side lamps",
  },
] as const;

export const PORTRAIT_GESTURE_OPTIONS = [
  {
    value: "around" as const,
    label: "Around the photo",
    hint: "Care gestures float in a ring around the portrait",
  },
  {
    value: "tray" as const,
    label: "On the offering tray",
    hint: "Gestures sit on a tray beneath the photo",
  },
] as const;

export const PORTRAIT_BACKDROP_OPTIONS = [
  {
    value: "maroon" as const,
    label: "Maroon",
    hint: "Current Kalvettu header gradient",
  },
  {
    value: "black" as const,
    label: "Black",
    hint: "Dark memorial announcement style",
  },
] as const;

export const DEFAULT_PORTRAIT_SHAPE: PortraitShape = "circle";
export const DEFAULT_PORTRAIT_GARLAND = false;
export const DEFAULT_PORTRAIT_GESTURE_PLACEMENT: PortraitGesturePlacement =
  "around";
/** Photo-real garland + taller brass lamp images instead of SVG décor. */
export const DEFAULT_PORTRAIT_RICH_DECOR = false;
export const DEFAULT_PORTRAIT_BACKDROP: PortraitBackdrop = "maroon";

export const PORTRAIT_GARLAND_SRC = "/memorial/garland.png";
export const PORTRAIT_LAMP_SRC = "/memorial/kuthu-vilakku.png";

function asBool(
  raw: boolean | string | null | undefined,
  fallback: boolean
): boolean {
  if (raw === true || raw === "true" || raw === "1" || raw === "on") {
    return true;
  }
  if (raw === false || raw === "false" || raw === "0" || raw === "off") {
    return false;
  }
  return fallback;
}

export function normalizePortraitShape(
  raw?: string | null
): PortraitShape {
  return raw === "square" ? "square" : DEFAULT_PORTRAIT_SHAPE;
}

export function normalizePortraitGarland(
  raw?: boolean | string | null
): boolean {
  return asBool(raw, DEFAULT_PORTRAIT_GARLAND);
}

export function normalizePortraitGesturePlacement(
  raw?: string | null
): PortraitGesturePlacement {
  return raw === "tray" ? "tray" : DEFAULT_PORTRAIT_GESTURE_PLACEMENT;
}

export function normalizePortraitRichDecor(
  raw?: boolean | string | null
): boolean {
  return asBool(raw, DEFAULT_PORTRAIT_RICH_DECOR);
}

export function normalizePortraitBackdrop(
  raw?: string | null
): PortraitBackdrop {
  return raw === "black" ? "black" : DEFAULT_PORTRAIT_BACKDROP;
}
