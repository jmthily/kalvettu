/** Public memorial cover / portrait presentation options. */

export type PortraitShape = "circle" | "oval" | "square" | "rectangle";
export type PortraitGesturePlacement = "around" | "tray";
export type PortraitBackdrop = "maroon" | "black";
/** none = off; thin = rim U (face clear); thick = fuller mala. */
export type PortraitGarlandStyle = "none" | "thin" | "thick";
/** Gold photo-frame moulding width / ornament. */
export type PortraitFrameStyle = "ornate" | "medium" | "plain";

export const PORTRAIT_SHAPE_OPTIONS = [
  {
    value: "circle" as const,
    label: "Circle",
    hint: "Classic round memorial photo",
  },
  {
    value: "oval" as const,
    label: "Oval",
    hint: "Tall portrait oval frame",
  },
  {
    value: "square" as const,
    label: "Square frame",
    hint: "Equal 1:1 square gold frame with side lamps",
  },
  {
    value: "rectangle" as const,
    label: "Rectangle frame",
    hint: "Tall 5:6 portrait gold frame with side lamps",
  },
] as const;

export const PORTRAIT_FRAME_STYLE_OPTIONS = [
  {
    value: "ornate" as const,
    label: "Decorative thick frame",
    hint: "Ornate gold moulding ≈ 1 cm, corner accents and maroon mat",
  },
  {
    value: "medium" as const,
    label: "Medium frame",
    hint: "Classic gold border ≈ 0.5 cm",
  },
  {
    value: "plain" as const,
    label: "Plain frame",
    hint: "Simple slim gold edge ≈ 0.25 cm",
  },
] as const;

export const PORTRAIT_GARLAND_STYLE_OPTIONS = [
  {
    value: "thin" as const,
    label: "Thin flower garland",
    hint: "Rim mala — orange–yellow top, red sides, jasmine tip; face stays clear",
  },
  {
    value: "thick" as const,
    label: "Thick flower garland",
    hint: "Fuller mala draped around the frame",
  },
  {
    value: "none" as const,
    label: "No garland",
    hint: "Portrait only, no flower mala",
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
    hint: "Gestures on a brass tray; panneer sembu and incense beside it",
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
export const DEFAULT_PORTRAIT_FRAME_STYLE: PortraitFrameStyle = "ornate";
export const DEFAULT_PORTRAIT_GARLAND = true;
export const DEFAULT_PORTRAIT_GARLAND_STYLE: PortraitGarlandStyle = "thin";
export const DEFAULT_PORTRAIT_GESTURE_PLACEMENT: PortraitGesturePlacement =
  "around";
/** Photo-real garland + taller brass lamp images instead of SVG décor. */
export const DEFAULT_PORTRAIT_RICH_DECOR = false;
export const DEFAULT_PORTRAIT_BACKDROP: PortraitBackdrop = "maroon";

export const PORTRAIT_GARLAND_THIN_SRC = "/memorial/garland-exact.png";
export const PORTRAIT_GARLAND_THICK_SRC = "/memorial/garland-thick.png";
/** @deprecated Prefer style-specific sources. */
export const PORTRAIT_GARLAND_SRC = PORTRAIT_GARLAND_THIN_SRC;
export const PORTRAIT_LAMP_SRC = "/memorial/kuthu-vilakku.png";
export const PORTRAIT_SHORT_LAMP_SRC = "/memorial/gestures/lamp.png";
export const PORTRAIT_PANNEER_SEMBU_SRC = "/memorial/panneer-sembu.png";
export const PORTRAIT_INCENSE_HOLDER_SRC = "/memorial/incense-holder.png";
export const PORTRAIT_FLOWERS_SRC = "/memorial/gestures/flowers.png";

export const PORTRAIT_GESTURE_ICON_SRC: Record<string, string> = {
  flowers: "/memorial/gestures/flowers.png",
  garland: "/memorial/gestures/garland.png",
  lamp: "/memorial/gestures/lamp.png",
  candle: "/memorial/gestures/candle.png",
  prayer: "/memorial/gestures/prayer.png",
  incense: "/memorial/gestures/incense.png",
  leaves: "/memorial/gestures/leaves.png",
};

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
  if (raw === "oval" || raw === "square" || raw === "rectangle" || raw === "circle") {
    return raw;
  }
  return DEFAULT_PORTRAIT_SHAPE;
}

export function normalizePortraitFrameStyle(
  raw?: string | null
): PortraitFrameStyle {
  if (raw === "medium" || raw === "plain" || raw === "ornate") return raw;
  // Legacy aliases
  if (raw === "thick" || raw === "decorative") return "ornate";
  if (raw === "thin") return "plain";
  return DEFAULT_PORTRAIT_FRAME_STYLE;
}

export function normalizePortraitGarland(
  raw?: boolean | string | null
): boolean {
  return asBool(raw, DEFAULT_PORTRAIT_GARLAND);
}

/**
 * Prefer explicit style. Legacy "exact" → thin.
 * Missing style + legacy false → none; legacy true → thick; else thin default.
 */
export function normalizePortraitGarlandStyle(
  style?: string | null,
  legacyGarland?: boolean | string | null
): PortraitGarlandStyle {
  if (style === "thin" || style === "exact") return "thin";
  if (style === "thick" || style === "none") return style;
  if (legacyGarland === false || legacyGarland === "false" || legacyGarland === "0") {
    return "none";
  }
  if (legacyGarland === true || legacyGarland === "true" || legacyGarland === "1") {
    return "thick";
  }
  return DEFAULT_PORTRAIT_GARLAND_STYLE;
}

export function portraitGarlandSrc(
  style: PortraitGarlandStyle
): string | null {
  if (style === "thin") return PORTRAIT_GARLAND_THIN_SRC;
  if (style === "thick") return PORTRAIT_GARLAND_THICK_SRC;
  return null;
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
