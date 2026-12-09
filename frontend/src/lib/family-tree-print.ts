export type FamilyTreePaper = "A4" | "A3" | "A2" | "A1" | "Letter" | "Tabloid";
export type FamilyTreeOrientation = "landscape" | "portrait";

export const FAMILY_TREE_PAPER_OPTIONS: {
  value: FamilyTreePaper;
  label: string;
}[] = [
  { value: "A4", label: "A4 (210 × 297 mm)" },
  { value: "A3", label: "A3 (297 × 420 mm)" },
  { value: "A2", label: "A2 (420 × 594 mm)" },
  { value: "A1", label: "A1 (594 × 841 mm)" },
  { value: "Letter", label: "Letter (8.5 × 11 in)" },
  { value: "Tabloid", label: "Tabloid / Ledger (11 × 17 in)" },
];

/** Approx printable content box in CSS px (96dpi), after ~0.35in margins. */
export const FAMILY_TREE_PAGE_CONTENT_PX: Record<
  FamilyTreePaper,
  Record<FamilyTreeOrientation, { width: number; height: number }>
> = {
  A4: {
    landscape: { width: 1050, height: 660 },
    portrait: { width: 680, height: 980 },
  },
  A3: {
    landscape: { width: 1500, height: 980 },
    portrait: { width: 980, height: 1420 },
  },
  A2: {
    landscape: { width: 2140, height: 1450 },
    portrait: { width: 1450, height: 2140 },
  },
  A1: {
    landscape: { width: 3060, height: 2120 },
    portrait: { width: 2120, height: 3060 },
  },
  Letter: {
    landscape: { width: 980, height: 730 },
    portrait: { width: 730, height: 980 },
  },
  Tabloid: {
    landscape: { width: 1540, height: 980 },
    portrait: { width: 980, height: 1540 },
  },
};

const PAGE_DIMENSIONS: Record<
  FamilyTreePaper,
  Record<FamilyTreeOrientation, string>
> = {
  A4: { landscape: "297mm 210mm", portrait: "210mm 297mm" },
  A3: { landscape: "420mm 297mm", portrait: "297mm 420mm" },
  A2: { landscape: "594mm 420mm", portrait: "420mm 594mm" },
  A1: { landscape: "841mm 594mm", portrait: "594mm 841mm" },
  Letter: { landscape: "11in 8.5in", portrait: "8.5in 11in" },
  Tabloid: { landscape: "17in 11in", portrait: "11in 17in" },
};

export function familyTreePageCss(
  paper: FamilyTreePaper,
  orientation: FamilyTreeOrientation
): string {
  const dims = PAGE_DIMENSIONS[paper][orientation];
  return `@page { size: ${dims}; margin: 0.35in; }`;
}

export function fitScale(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number,
  maxHeight: number
): number {
  if (naturalWidth < 40 || naturalHeight < 40) return 1;
  return Math.min(1, maxWidth / naturalWidth, maxHeight / naturalHeight);
}
