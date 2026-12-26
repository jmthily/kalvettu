import type { Memorial } from "@/lib/types";

export type KalvettuFontKey =
  | "serif"
  | "sans"
  | "noto-serif-tamil"
  | "noto-sans-tamil"
  | "tiro-tamil"
  | "anek-tamil"
  | "kavivanar"
  | "playfair"
  | "merriweather"
  | "lora"
  | "cormorant";

export const KALVETTU_FONT_OPTIONS: {
  value: KalvettuFontKey;
  label: string;
  group: "Tamil" | "English" | "Default";
  css: string;
}[] = [
  {
    value: "serif",
    label: "Default Book Serif",
    group: "Default",
    css: "var(--font-noto-serif-tamil), Georgia, serif",
  },
  {
    value: "sans",
    label: "Default Clean Sans",
    group: "Default",
    css: "var(--font-noto-sans-tamil), var(--font-geist-sans), sans-serif",
  },
  {
    value: "noto-serif-tamil",
    label: "Noto Serif Tamil (தமிழ் புத்தகம்)",
    group: "Tamil",
    css: "var(--font-noto-serif-tamil), Georgia, serif",
  },
  {
    value: "tiro-tamil",
    label: "Tiro Tamil (பாரம்பரிய கல்வெட்டு)",
    group: "Tamil",
    css: "var(--font-tiro-tamil), var(--font-noto-serif-tamil), serif",
  },
  {
    value: "kavivanar",
    label: "Kavivanar (கவிதை / கையெழுத்து)",
    group: "Tamil",
    css: "var(--font-kavivanar), var(--font-noto-serif-tamil), cursive",
  },
  {
    value: "noto-sans-tamil",
    label: "Noto Sans Tamil (நவீன தமிழ்)",
    group: "Tamil",
    css: "var(--font-noto-sans-tamil), sans-serif",
  },
  {
    value: "anek-tamil",
    label: "Anek Tamil (அநேக் தமிழ்)",
    group: "Tamil",
    css: "var(--font-anek-tamil), sans-serif",
  },
  {
    value: "playfair",
    label: "Playfair Display (Elegant Serif)",
    group: "English",
    css: "var(--font-playfair), var(--font-noto-serif-tamil), Georgia, serif",
  },
  {
    value: "cormorant",
    label: "Cormorant Garamond (Classical)",
    group: "English",
    css: "var(--font-cormorant), var(--font-noto-serif-tamil), Georgia, serif",
  },
  {
    value: "lora",
    label: "Lora (Literary Serif)",
    group: "English",
    css: "var(--font-lora), var(--font-noto-serif-tamil), Georgia, serif",
  },
  {
    value: "merriweather",
    label: "Merriweather (Book Serif)",
    group: "English",
    css: "var(--font-merriweather), var(--font-noto-serif-tamil), Georgia, serif",
  },
];

export function resolveKalvettuFontFamily(fontKey?: string | null): string {
  const match = KALVETTU_FONT_OPTIONS.find((o) => o.value === fontKey);
  return match?.css ?? "var(--font-noto-serif-tamil), Georgia, serif";
}

export type CoverElementKind = "text" | "image";

export interface CoverElement {
  id: string;
  kind: CoverElementKind;
  /** Position in % of A5 canvas (0..100). */
  x: number;
  y: number;
  /** Width in % of A5 canvas (5..100). */
  w: number;
  /** Optional height in % of A5 canvas (for images). */
  h?: number;
  // Text properties
  text?: string;
  /** Optional inline formatting for selected lines or words. */
  html?: string;
  fontSize?: number; // px at 360px base canvas width
  color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  font?: KalvettuFontKey;
  lang?: "ta" | "en";
  // Image properties
  /** Either a static `/kalvettu/...` path, a `media:<mediaId>` reference, or `cover-top` / `cover-bottom` / `lamp`. */
  imageRef?: string;
  fit?: "contain" | "cover";
  rounded?: boolean;
}

export type PageNumberPosition = "top" | "bottom";

export function normalizePageNumberPosition(
  raw?: string | null
): PageNumberPosition {
  return raw === "top" ? "top" : "bottom";
}

/** Page numbers stay on unless a page or section explicitly hides them. */
export function normalizeShowPageNumber(raw?: boolean | null): boolean {
  return raw !== false;
}

export interface BookCoverDesign {
  /** When false, renders the standard automatic Kalvettu layout. */
  useCustom: boolean;
  /** Page number placement. Default bottom. */
  pageNumberPosition?: PageNumberPosition;
  /** When false, hide the page number on this leaf. Default true. */
  showPageNumber?: boolean;
  /** Editable page title / heading label (e.g. replaces default "கீதாசாரம்" on back cover). */
  pageTitle?: string;
  bgColor?: string;
  bgGradientTo?: string;
  borderColor?: string;
  /** Full-page parchment / frame under canvas content. Static path or `media:<id>`. */
  parchmentRef?: string;
  /** Deity art layered on the parchment. Static path or `media:<id>`. */
  deityRef?: string;
  /** Skanda-style (above banner) or Saraswati-style (below banner). */
  deityPlacement?: DeityOverlayPlacement;
  /** Optional fine-tune of deity top position (% from page top). */
  deityTopPct?: number;
  /** Deity width as % of page width (default from PARCHMENT_LAYOUT). */
  deityWidthPct?: number;
  elements: CoverElement[];
}

/**
 * Page 3 layout:
 * - classic — framed memorial portrait + birth/passing labels + திதி வெண்பா (book view until the canvas is saved)
 * - other values — saved flexible layouts that still render until the page is saved from the freeform canvas
 */
export type InnerCoverContentMode =
  | "classic"
  | "text"
  | "image"
  | "combination"
  | "headingOnImage"
  | "parchment";

export type ProfilePageLayoutSource = "template" | "canvas";
export type ProfileLampStyle = "none" | "tall" | "short";
export type ProfilePhotoShape = "square" | "rectangle";

export interface ProfilePageTemplate {
  /** `profile` uses the memorial portrait; otherwise `media:<id>`. */
  photoRef?: string;
  shape?: ProfilePhotoShape;
  lampStyle?: ProfileLampStyle;
  showIncense?: boolean;
  showFlowers?: boolean;
  garlandStyle?: "none" | "thin" | "thick";
  leftLabel?: string;
  leftDate?: string;
  rightLabel?: string;
  rightDate?: string;
  venba?: string;
  pageNumberPosition?: PageNumberPosition;
  showPageNumber?: boolean;
}

export interface InnerCoverConfig {
  /**
   * How to fill Page 3. Default / omitted = classic portrait layout.
   * Use image / text / combination / headingOnImage for flexible section layouts.
   */
  contentMode?: InnerCoverContentMode;
  /**
   * Profile page can use the built-in portrait template or the existing
   * freeform canvas / saved configuration.
   */
  layoutSource?: ProfilePageLayoutSource;
  profileTemplate?: ProfilePageTemplate;
  pageNumberPosition?: PageNumberPosition;
  showPageNumber?: boolean;
  shape?: "circle" | "oval" | "square" | "rectangle";
  photoSize?: "sm" | "md" | "lg";
  /** Fine-grained portrait size percentage (50–130%, default 100). */
  photoScalePct?: number;
  frameStyle?: "ornate" | "medium" | "plain";
  garlandStyle?: "none" | "thin" | "thick" | "classic";
  bottomFlowers?: boolean;
  showSideLamps?: boolean;
  leftLabel?: string;
  leftDate?: string;
  rightLabel?: string;
  rightDate?: string;
  thithiVenba?: string;
  fontFamily?: KalvettuFontKey;
  /**
   * Body text when contentMode is not classic (defaults to thithiVenba if empty).
   */
  pageText?: string;
  /** Formatting for non-classic Page 3 layouts (image + words, heading on picture, …). */
  formatting?: SectionPageStyle;
}

/** Extra book pages for a long hymn (e.g. சிவபுராணம் page 2 with a second image). */
export interface ThothiramContinuationPage {
  id: string;
  /** Optional page title override (defaults to hymn title + page number). */
  title?: string;
  text: string;
  formatting?: SectionPageStyle;
}

export interface ThothiramSectionData {
  text: string;
  /** Static `/kalvettu/deities/...` path or `media:<mediaId>`. */
  deityImage?: string;
  imagePosition?: "top" | "middle" | "bottom" | "left" | "right";
  /** Optional rich formatting & freeform canvas override. */
  formatting?: SectionPageStyle;
  /**
   * Additional A5 pages after the main hymn page — each can have its own
   * text and section image (e.g. Sivapuranam image 1 on page 1, image 2 on page 2).
   */
  continuationPages?: ThothiramContinuationPage[];
}

/**
 * Unified section content mode for every Kalvettu leaf.
 * 1. default — use the section’s suggested / traditional wording
 * 2. image — full-frame page image only
 * 3. text — words only (rich word editor)
 * 4. combination — words + page image and/or images inside the writing
 * 5. headingOnImage — half-page picture with title locked on top of the image
 * 6. parchment — reusable ornate frame + optional deity overlay + banner title + words
 */
export type SectionLayoutMode =
  | "default"
  | "text"
  | "image"
  | "combination"
  | "headingOnImage"
  | "parchment";

export const SECTION_CONTENT_MODE_OPTIONS: {
  value: SectionLayoutMode;
  step: number;
  label: string;
  hint: string;
}[] = [
  {
    value: "default",
    step: 1,
    label: "Default wording",
    hint: "Use the suggested Tamil / English text for this section",
  },
  {
    value: "image",
    step: 2,
    label: "Full-page image",
    hint: "One image fills the whole A5 leaf",
  },
  {
    value: "text",
    step: 3,
    label: "Words only",
    hint: "Write or paste text with the word editor — no page image",
  },
  {
    value: "combination",
    step: 4,
    label: "Image + words",
    hint: "Page picture above/beside/between text, or pictures inside your writing",
  },
  {
    value: "headingOnImage",
    step: 5,
    label: "Heading on page picture",
    hint: "Half-page picture with the title locked on the top of the image; words below",
  },
  {
    value: "parchment",
    step: 6,
    label: "Parchment + deity",
    hint: "Neutral ornate frame for any section — swap the god image and title; write verses below",
  },
];

/** Neutral reusable ornate cream frame (empty red banner). */
export const ORNATE_PARCHMENT_NEUTRAL =
  "/kalvettu/frames/ornate-parchment-neutral.jpg";

/** Where the deity sits on the neutral parchment. */
export type DeityOverlayPlacement = "aboveBanner" | "belowBanner";

export interface ParchmentFrameOption {
  id: string;
  label: string;
  hint: string;
  src: string;
  /** Empty banner — pair with deity overlay + heading text. */
  neutral: boolean;
  /** Suggested Tamil title when applying a ready-made (baked) template. */
  bakedHeading?: string;
}

/**
 * Decorative A5 frames shared across every Kalvettu section.
 * Prefer the neutral frame + deity overlay; ready-mades are one-click baked pages.
 */
export const PARCHMENT_FRAME_GALLERY: ParchmentFrameOption[] = [
  {
    id: "ornate-neutral",
    label: "Ornate parchment (neutral)",
    hint: "Reusable cream frame — add any deity and write the title in the red banner",
    src: ORNATE_PARCHMENT_NEUTRAL,
    neutral: true,
  },
  {
    id: "skanda-ready",
    label: "Skanda Sashti (ready-made)",
    hint: "Murugan + ஸ்கந்த சஷ்டி கவசம் already painted in — use as a full leaf",
    src: "/kalvettu/frames/skanda-sashti-ready.jpg",
    neutral: false,
    bakedHeading: "ஸ்கந்த சஷ்டி கவசம்",
  },
  {
    id: "sakalakala-ready",
    label: "Sakalakala Valli (ready-made)",
    hint: "Saraswati already painted in — use as a full leaf",
    src: "/kalvettu/frames/sakalakala-valli-ready.jpg",
    neutral: false,
    bakedHeading: "சகலகலாவல்லி மாலை",
  },
  {
    id: "ganesha-ready",
    label: "Vinayagar parchment (ready-made)",
    hint: "Ganesha parchment with banner — use as a full leaf or heading template",
    src: "/kalvettu/frames/ganesha-parchment-ready.jpg",
    neutral: false,
    bakedHeading: "விநாயகர் துதி",
  },
];

/** Calibrated layout slots for the neutral ornate parchment (768×1024). */
export const PARCHMENT_LAYOUT = {
  /** Red banner vertical center for overlay title. */
  bannerTopPct: 10.5,
  /** Deity above the red banner (Skanda-style). */
  deityAbove: { topPct: 1.2, widthPct: 24 },
  /** Deity below the red banner (Saraswati-style). */
  deityBelow: { topPct: 16.5, widthPct: 36 },
  /** Body text insets (% of page). */
  content: {
    sidePct: 9,
    topPctNoDeity: 20,
    topPctAboveBanner: 20,
    topPctBelowBanner: 42,
    bottomPct: 13,
  },
} as const;

/** Guided Page 3 content choices (classic portrait + shared section modes). */
export const INNER_COVER_CONTENT_MODE_OPTIONS: {
  value: InnerCoverContentMode;
  step: number;
  label: string;
  hint: string;
}[] = [
  {
    value: "classic",
    step: 1,
    label: "Classic portrait",
    hint: "Framed profile photo, lamps, birth/passing labels, and திதி வெண்பா",
  },
  {
    value: "image",
    step: 2,
    label: "Full-page image",
    hint: "Replace the whole page with one image",
  },
  {
    value: "text",
    step: 3,
    label: "Words only",
    hint: "Write திதி வெண்பா or other text with the word editor — no page picture",
  },
  {
    value: "combination",
    step: 4,
    label: "Image + words",
    hint: "Page picture with words below, beside, or between",
  },
  {
    value: "headingOnImage",
    step: 5,
    label: "Heading on page picture",
    hint: "Half-page picture with the name locked on top; words below",
  },
  {
    value: "parchment",
    step: 6,
    label: "Parchment + deity",
    hint: "Neutral ornate frame — add a god image and title, then திதி வெண்பா below",
  },
];

/**
 * Ornamental A5 page frames — book-wide default, overridable per section.
 * classic = gold double border · temple = maroon temple arch · lotus = soft lotus band
 */
export type KalvettuPageFrameId = "classic" | "temple" | "lotus";

export const KALVETTU_PAGE_FRAME_OPTIONS: {
  value: KalvettuPageFrameId;
  label: string;
  description: string;
}[] = [
  {
    value: "classic",
    label: "Classic gold",
    description: "Warm cream leaf with gold double frame (default Kalvettu look).",
  },
  {
    value: "temple",
    label: "Temple maroon",
    description: "Deep maroon border with temple-pillar corners.",
  },
  {
    value: "lotus",
    label: "Lotus band",
    description: "Soft floral / lotus band framing the page.",
  },
];

export interface SectionPageStyle {
  /** Custom page heading override (defaults to the section's default title). */
  headingText?: string;
  /** Toggle page heading on/off (defaults to true). */
  showHeading?: boolean;
  /** default | image | text | combination | headingOnImage — see SECTION_CONTENT_MODE_OPTIONS. */
  layoutMode?: SectionLayoutMode;
  /**
   * When true (or layoutMode is headingOnImage), the page heading is drawn on
   * top of the page picture (e.g. decorative banner templates).
   */
  headingOnImage?: boolean;
  /** Vertical position of overlay heading as % from the top of the page picture (default ~9). */
  headingOnImageTopPct?: number;
  /** Optional selection-formatted HTML (per-paragraph alignment, colors, fonts, bold, italic, sizes). */
  richHtml?: string;
  fontFamily?: KalvettuFontKey;
  fontSize?: number; // px at 360px base canvas width (default 13)
  color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  imageRef?: string;
  /** Section image placement on the A5 leaf (inline images still go anywhere in the text). */
  imagePosition?: "top" | "middle" | "bottom" | "left" | "right";
  /** Section image height as % of the A5 page (5–100). Use ~100 for a full-page image (e.g. Samarpanam). */
  imageHeightPct?: number;
  /** How the section image fills its box: contain (whole image) or cover (fill frame). */
  imageFit?: "contain" | "cover";
  /** Override the book-wide ornamental frame for this leaf only. */
  pageFrame?: KalvettuPageFrameId;
  /**
   * Full-page decorative parchment / frame under content (layoutMode `parchment`).
   * Prefer the neutral ornate frame, then layer `deityOverlayRef` + banner title.
   */
  pageTemplateRef?: string;
  /** Deity / god art layered on the parchment (static path or `media:<id>`). */
  deityOverlayRef?: string;
  /** Skanda-style (above banner) or Saraswati-style (below banner). */
  deityOverlayPlacement?: DeityOverlayPlacement;
  /** Deity width as % of page width (default from PARCHMENT_LAYOUT). */
  deityOverlayWidthPct?: number;
  /** Optional fine-tune of deity top position (% from page top). */
  deityOverlayTopPct?: number;
  /** When `useCustom` is true, renders full draggable A5 canvas instead of simple flow layout. */
  customCanvas?: BookCoverDesign;
  /**
   * Skanda Sashti Kavasam: the hymn is stored as one flowing text and the book
   * paginates it automatically.
   */
  kavasamFlow?: boolean;
  /** Kavasam text-box left edge, as % of the painted parchment. */
  kavasamBoxXPct?: number;
  /** Kavasam text-box top edge, as % of the painted parchment. */
  kavasamBoxYPct?: number;
  /** Kavasam text-box width, as % of the painted parchment. */
  kavasamBoxWidthPct?: number;
  /** Kavasam text-box height, as % of the painted parchment. */
  kavasamBoxHeightPct?: number;
  /** Page number placement for this leaf. Default bottom. */
  pageNumberPosition?: PageNumberPosition;
  /** When false, hide the page number on this leaf. Default true. */
  showPageNumber?: boolean;
}

export function pageNumberPositionFromStyle(
  style?: SectionPageStyle | null,
  canvas?: BookCoverDesign | null
): PageNumberPosition {
  return normalizePageNumberPosition(
    canvas?.pageNumberPosition ??
      style?.customCanvas?.pageNumberPosition ??
      style?.pageNumberPosition
  );
}

export function showPageNumberFromStyle(
  style?: SectionPageStyle | null,
  canvas?: BookCoverDesign | null
): boolean {
  return normalizeShowPageNumber(
    canvas?.showPageNumber ??
      style?.customCanvas?.showPageNumber ??
      style?.showPageNumber
  );
}

export function sectionHtmlPlain(html?: string): string {
  return (html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Render a saved freeform canvas when it is the active design, or when the
 * guided page is empty but the canvas still holds the last saved images/text.
 */
export function sectionCanvasShouldRender(
  style?: SectionPageStyle | null
): style is SectionPageStyle & { customCanvas: BookCoverDesign } {
  const canvas = style?.customCanvas;
  if (!canvas?.elements?.length) return false;
  if (canvas.useCustom) return true;
  return (
    !style?.imageRef &&
    !style?.pageTemplateRef &&
    !style?.deityOverlayRef &&
    !sectionHtmlPlain(style?.richHtml)
  );
}

export type KalvettuSectionId =
  | "frontCover"
  | "samarpanam"
  | "innerCover"
  | "thothiram.vinayagarThuthi"
  | "thothiram.panchapuranam"
  | "thothiram.vinayagarAgaval"
  | "thothiram.thiruvasagamSivapuranam"
  | "thothiram.thirumurugatruppadai"
  | "thothiram.sakalakalavalliMalai"
  | "thothiram.skanthaSashtiKavasam"
  | "biography"
  | "tributes"
  | "photos"
  | "nanriNavilalTamil"
  | "acknowledgementsEnglish"
  | "oorchirappu"
  | "mudivurai"
  | "family"
  | "backCover";

export type ThothiramKey =
  | "vinayagarThuthi"
  | "panchapuranam"
  | "vinayagarAgaval"
  | "thiruvasagamSivapuranam"
  | "thirumurugatruppadai"
  | "sakalakalavalliMalai"
  | "skanthaSashtiKavasam";

export type CustomBookPagePlacement =
  | "after-front-cover"
  | "after-samarpanam"
  | "after-inner-cover"
  /** After a specific hymn inside section 4 (e.g. after-thothiram.panchapuranam). */
  | `after-thothiram.${ThothiramKey}`
  | "after-thothiram"
  | "after-biography"
  | "after-tributes"
  | "after-photos"
  | "after-oorchirappu"
  | "before-back-cover";

export const CUSTOM_PAGE_PLACEMENT_OPTIONS: {
  value: CustomBookPagePlacement;
  label: string;
}[] = [
  {
    value: "after-front-cover",
    label: "Beginning — after 1. Front Cover",
  },
  { value: "after-samarpanam", label: "After 2. சமர்ப்பணம்" },
  { value: "after-inner-cover", label: "After 3. Memorial portrait / திதி" },
  {
    value: "after-thothiram.vinayagarThuthi",
    label: "Within 4. After 4.1 விநாயகர் துதி",
  },
  {
    value: "after-thothiram.panchapuranam",
    label: "Within 4. After 4.2 பஞ்சபுராணம்",
  },
  {
    value: "after-thothiram.vinayagarAgaval",
    label: "Within 4. After 4.3 விநாயகர் அகவல்",
  },
  {
    value: "after-thothiram.thiruvasagamSivapuranam",
    label: "Within 4. After 4.4 திருவாசகம் · சிவபுராணம்",
  },
  {
    value: "after-thothiram.thirumurugatruppadai",
    label: "Within 4. After 4.5 திருமுருகாற்றுப்படை",
  },
  {
    value: "after-thothiram.sakalakalavalliMalai",
    label: "Within 4. After 4.6 சகலகலாவல்லி மாலை",
  },
  {
    value: "after-thothiram.skanthaSashtiKavasam",
    label: "Within 4. After 4.7 ஸ்கந்த சஷ்டி கவசம்",
  },
  {
    value: "after-thothiram",
    label: "After all of 4. தோத்திரப் பாடல்கள்",
  },
  { value: "after-biography", label: "After 5. Biography" },
  { value: "after-tributes", label: "After 5. Tributes" },
  { value: "after-photos", label: "After 6. Photos" },
  { value: "after-oorchirappu", label: "After 8. ஊர்ச்சிறப்பு" },
  {
    value: "before-back-cover",
    label: "Near end — before 10. Back Cover (கீதாசாரம்)",
  },
];

export interface CustomBookPage {
  id: string;
  title: string;
  visible: boolean;
  placement: CustomBookPagePlacement;
  text: string;
  style: SectionPageStyle;
}

export interface DeathNoticeConfig {
  enabled?: boolean;
  /** Legacy single heading (kept for backwards compatibility). */
  heading?: string;
  headingTamil?: string;
  headingEnglish?: string;
  headingOther?: string;
  mediaOutlet?: string;
  publishedDate?: string;
  body?: string;
  /** Legacy single image ID (kept for backwards compatibility). */
  imageMediaId?: string;
  /** Multiple uploaded media/newspaper death notice image IDs. */
  imageMediaIds?: string[];
  /** Show rotating links to other public Kalvettu pages on the Death Notice page (defaults to true). */
  showOtherKalvettu?: boolean;
}

export interface FuneralVideoItem {
  id: string;
  title: string;
  url: string;
  kind: "livestream" | "recording";
  scheduledAt?: string;
  note?: string;
}

export interface BookPageBackgroundConfig {
  /** Page background color (hex, e.g. "#fffdf8", "#fef7ec"). */
  color?: string;
  /** Optional uploaded background image (`media:<mediaId>` or static path). */
  imageRef?: string;
  /** How the background image fits: "cover" (fill page) or "contain" (fit inside). */
  imageFit?: "cover" | "contain";
  /** Background image opacity (0.05..1, default 0.25) so text stays readable. */
  imageOpacity?: number;
}

/**
 * How a tribute leaf is laid out in the Kalvettu book (Print / online book).
 * Section defaults + optional per-tribute overrides in Manage tributes.
 */
/** How relationship / location / date sit under the “from” name. */
export type TributeMetaLayout = "inline" | "stack" | "beside";

/**
 * How the “Tribute from …” heading is laid out (style only — not the name text):
 * - inline — “Tribute from Name” on one row
 * - stack — “Tribute from” on row 1, name on row 2 (better for long names)
 * - nameOnly — show the name alone (no “Tribute from” prefix)
 */
export type TributeFromLayout = "inline" | "stack" | "nameOnly";

export interface TributeBookPageStyle {
  /** Displayed “from” name on the book page (defaults to tribute.name). */
  fromName?: string;
  /**
   * From-line layout (default inline). Controls rows / prefix — not the name content.
   */
  fromLayout?: TributeFromLayout;
  /** Font size for the “Tribute from …” line only (px). */
  fromFontSize?: number;
  /** Horizontal alignment of the from line. */
  fromAlign?: "left" | "center" | "right";
  /** Nudge the “from” name left/right (px; negative = left). */
  fromOffsetX?: number;
  /** Nudge the “from” name up/down (px; positive = down). */
  fromOffsetY?: number;
  /** Show relationship / location / date under the name (default true). */
  showMeta?: boolean;
  /** Include relationship when showMeta is on (default true). */
  showRelationship?: boolean;
  /** Include location when showMeta is on (default true). */
  showLocation?: boolean;
  /** Include date when showMeta is on (default true). */
  showDate?: boolean;
  /**
   * Meta line layout (default inline — one compact row):
   * - inline — name, then one line: relationship · location · date
   * - stack — each field on its own row
   * - beside — name left, meta right on the same row
   */
  metaLayout?: TributeMetaLayout;
  /** Font size for the meta line only (px). Defaults slightly smaller than body. */
  metaFontSize?: number;
  /** Nudge relationship / location / date left/right (px). */
  metaOffsetX?: number;
  /** Nudge relationship / location / date up/down (px; positive = down). */
  metaOffsetY?: number;
  /**
   * Starting body size (px) at A5. Book leaves grow or shrink this to fill
   * the page and continue leftover text onto the next leaf.
   */
  fontSize?: number;
  /** Nudge the tribute message left/right (px). */
  bodyOffsetX?: number;
  /** Nudge the tribute message up/down (px; positive = down). */
  bodyOffsetY?: number;
  /** Kept for older saved books; tribute leaves no longer use columns. */
  columns?: 1 | 2 | 3;
  /** Background picture for this tribute page (`media:<id>` or static path). */
  backgroundImageRef?: string;
  /** 0–1 opacity for the background picture (default ~0.22). */
  backgroundOpacity?: number;
  backgroundFit?: "cover" | "contain";
  /**
   * Pagination is always automatic. Older saved `one` / `two` values are ignored.
   */
  pageMode?: "auto" | "one" | "two";
}

export interface TributesBookConfig {
  /** Defaults applied to every tribute leaf unless overridden. */
  defaults?: TributeBookPageStyle;
  /** Per-tribute overrides keyed by tributeId. */
  byTributeId?: Record<string, TributeBookPageStyle>;
  /**
   * Tributes that share one A5 leaf. Each inner array is one page group
   * (2+ tributeIds). Order inside a group follows book tribute order.
   */
  sharedPages?: string[][];
}

/**
 * Tribute leaves keep only the displayed name and background.
 * Older saved type, offset, column, and page-mode values are ignored so
 * each leaf can fill and paginate automatically.
 */
export function applySharedTributeFormatting(
  defaults: TributeBookPageStyle | undefined,
  override: TributeBookPageStyle | undefined
): TributeBookPageStyle {
  const merged: TributeBookPageStyle = {};
  const fromName = override?.fromName ?? defaults?.fromName;
  if (fromName !== undefined) merged.fromName = fromName;
  const backgroundImageRef =
    override?.backgroundImageRef ?? defaults?.backgroundImageRef;
  if (backgroundImageRef) merged.backgroundImageRef = backgroundImageRef;
  const backgroundOpacity =
    override?.backgroundOpacity ?? defaults?.backgroundOpacity;
  if (backgroundOpacity !== undefined) {
    merged.backgroundOpacity = backgroundOpacity;
  }
  const backgroundFit = override?.backgroundFit ?? defaults?.backgroundFit;
  if (backgroundFit) merged.backgroundFit = backgroundFit;
  return merged;
}

export function resolveTributeBookStyle(
  cfg: TributesBookConfig | null | undefined,
  tributeId: string
): TributeBookPageStyle {
  return applySharedTributeFormatting(
    cfg?.defaults,
    cfg?.byTributeId?.[tributeId]
  );
}

/**
 * Inner Kalvettu chapters that admins can reorder (front/back covers stay fixed).
 */
export const KALVETTU_MOVABLE_CHAPTERS = [
  { id: "samarpanam", label: "2. சமர்ப்பணம்" },
  { id: "innerCover", label: "3. Memorial portrait / திதி" },
  { id: "thothiram", label: "4. தோத்திரப் பாடல்கள்" },
  { id: "biography", label: "5. Biography" },
  { id: "tributes", label: "6. Tributes & memories" },
  { id: "photos", label: "7. Photos / Media" },
  { id: "nanriNavilalTamil", label: "8. நன்றி நவிலல்" },
  { id: "acknowledgementsEnglish", label: "9. Acknowledgements" },
  { id: "oorchirappu", label: "10. ஊர்ச்சிறப்பு" },
  { id: "mudivurai", label: "11. முடிவுரை" },
  { id: "family", label: "12. Family tree" },
] as const;

export type KalvettuMovableChapterId =
  (typeof KALVETTU_MOVABLE_CHAPTERS)[number]["id"];

export const DEFAULT_KALVETTU_CHAPTER_ORDER: KalvettuMovableChapterId[] =
  KALVETTU_MOVABLE_CHAPTERS.map((c) => c.id);

export function normalizeKalvettuChapterOrder(
  raw?: string[] | null
): KalvettuMovableChapterId[] {
  const allowed = new Set<string>(DEFAULT_KALVETTU_CHAPTER_ORDER);
  const seen = new Set<string>();
  const ordered: KalvettuMovableChapterId[] = [];
  for (const key of raw ?? []) {
    if (!allowed.has(key) || seen.has(key)) continue;
    seen.add(key);
    ordered.push(key as KalvettuMovableChapterId);
  }
  for (const key of DEFAULT_KALVETTU_CHAPTER_ORDER) {
    if (!seen.has(key)) ordered.push(key);
  }
  return ordered;
}

export interface KalvettuBookConfig {
  /** Page background colour or uploaded background image applied to Kalvettu book pages. */
  pageBackground?: BookPageBackgroundConfig;
  /**
   * Default ornamental frame for every inner Kalvettu leaf.
   * Individual sections may override via sectionStyles[].pageFrame.
   */
  pageFrame?: KalvettuPageFrameId;
  /** Per-section display checklist (defaults to true when omitted). */
  visibility?: Partial<Record<KalvettuSectionId, boolean>>;
  /** Per-section formatting, image & optional freeform A5 canvas. */
  sectionStyles?: Partial<Record<KalvettuSectionId, SectionPageStyle>>;
  /**
   * Extra A5 pages for any chapter section (samarpanam, biography, nanri, etc.).
   * Thothiram hymns also use thothiram[key].continuationPages (kept for compatibility).
   */
  sectionExtraPages?: Partial<Record<string, ThothiramContinuationPage[]>>;
  /** User-created custom A5 pages (images, diagrams, formatted text, freeform canvas). */
  customPages?: CustomBookPage[];
  /**
   * Order of movable inner chapters in Print / online Kalvettu.
   * Front cover stays first; back cover stays last.
   */
  chapterOrder?: string[];
  /** Per-section default expanded (true) or collapsed (false) state on the public memorial view page. */
  sectionExpanded?: Partial<Record<string, boolean>>;
  /** Optional Death Notice (மரண அறிவித்தல்) page sent to media. */
  deathNotice?: DeathNoticeConfig;
  /** Funeral service live streams and recorded/past YouTube or video links. */
  funeralVideos?: FuneralVideoItem[];
  /** Show a decorative bunch of flowers at the bottom rim of the memorial portrait frame. */
  portraitBottomFlowers?: boolean;
  /** Fine-grained portrait size percentage (50–130%, default 100) on the public memorial page. */
  portraitScalePct?: number;
  /** Tribute leaf layout for Print Kalvettu / online book (name, background). */
  tributesBook?: TributesBookConfig;
  frontCover?: BookCoverDesign;
  backCover?: BookCoverDesign;
  innerCover?: InnerCoverConfig;
  thothiram?: Partial<Record<ThothiramKey, ThothiramSectionData>>;
  nanriNavilalTamil?: string;
  acknowledgementsEnglish?: string;
  oorchirappu?: string;
}

export function resolvePageFrame(
  cfg: KalvettuBookConfig | null | undefined,
  style?: SectionPageStyle | null
): KalvettuPageFrameId {
  return style?.pageFrame ?? cfg?.pageFrame ?? "classic";
}

const BOOK_PAGE_SECTION: Record<string, KalvettuSectionId> = {
  cover: "frontCover",
  "back-cover": "backCover",
  samarpanam: "samarpanam",
  "memorial-cover": "innerCover",
  bio: "biography",
  media: "photos",
  "nanri-navilal-ta": "nanriNavilalTamil",
  "acknowledgements-en": "acknowledgementsEnglish",
  oorchirappu: "oorchirappu",
  mudivurai: "mudivurai",
  family: "family",
};

export function resolvedProfileTemplate(
  inner?: InnerCoverConfig | null,
  dates?: { birth?: string; passing?: string }
): Required<
  Pick<
    ProfilePageTemplate,
    | "photoRef"
    | "shape"
    | "lampStyle"
    | "showIncense"
    | "showFlowers"
    | "garlandStyle"
    | "leftLabel"
    | "leftDate"
    | "rightLabel"
    | "rightDate"
    | "venba"
    | "pageNumberPosition"
    | "showPageNumber"
  >
> {
  const t = inner?.profileTemplate ?? {};
  const garland =
    t.garlandStyle ??
    (inner?.garlandStyle === "none" ||
    inner?.garlandStyle === "thin" ||
    inner?.garlandStyle === "thick"
      ? inner.garlandStyle
      : "thick");
  return {
    photoRef: t.photoRef?.trim() || "profile",
    shape: t.shape === "square" ? "square" : "rectangle",
    lampStyle:
      t.lampStyle === "none" || t.lampStyle === "short" ? t.lampStyle : "tall",
    showIncense: t.showIncense ?? true,
    showFlowers: t.showFlowers ?? true,
    garlandStyle: garland,
    leftLabel: t.leftLabel ?? inner?.leftLabel ?? "மண்ணில்",
    leftDate: t.leftDate ?? inner?.leftDate ?? dates?.birth ?? "",
    rightLabel: t.rightLabel ?? inner?.rightLabel ?? "விண்ணில்",
    rightDate: t.rightDate ?? inner?.rightDate ?? dates?.passing ?? "",
    venba: t.venba ?? inner?.thithiVenba ?? inner?.pageText ?? "",
    pageNumberPosition: normalizePageNumberPosition(
      t.pageNumberPosition ?? inner?.pageNumberPosition
    ),
    showPageNumber: normalizeShowPageNumber(
      t.showPageNumber ?? inner?.showPageNumber
    ),
  };
}

function folioStyleForBookPage(
  pageId: string,
  cfg: KalvettuBookConfig
): { pageNumberPosition?: PageNumberPosition; showPageNumber?: boolean } {
  if (pageId === "cover") {
    return {
      pageNumberPosition: cfg.frontCover?.pageNumberPosition,
      showPageNumber: cfg.frontCover?.showPageNumber,
    };
  }
  if (pageId === "back-cover") {
    return {
      pageNumberPosition: cfg.backCover?.pageNumberPosition,
      showPageNumber: cfg.backCover?.showPageNumber,
    };
  }
  if (pageId === "memorial-cover") {
    const inner = cfg.innerCover;
    if (inner?.layoutSource === "template") {
      const template = resolvedProfileTemplate(inner);
      return {
        pageNumberPosition: template.pageNumberPosition,
        showPageNumber: template.showPageNumber,
      };
    }
    return {
      pageNumberPosition:
        inner?.formatting?.customCanvas?.pageNumberPosition ??
        inner?.formatting?.pageNumberPosition ??
        inner?.pageNumberPosition,
      showPageNumber:
        inner?.formatting?.customCanvas?.showPageNumber ??
        inner?.formatting?.showPageNumber ??
        inner?.showPageNumber,
    };
  }
  if (pageId.startsWith("thothiram-")) {
    const rest = pageId
      .slice("thothiram-".length)
      .replace(/-flow-\d+$/, "");
    const contAt = rest.indexOf("-cont-");
    if (contAt >= 0) {
      const key = rest.slice(0, contAt) as ThothiramKey;
      const contId = rest.slice(contAt + "-cont-".length);
      const cont = cfg.thothiram?.[key]?.continuationPages?.find(
        (item) => item.id === contId
      );
      return {
        pageNumberPosition: pageNumberPositionFromStyle(cont?.formatting),
        showPageNumber: showPageNumberFromStyle(cont?.formatting),
      };
    }
    const key = rest as ThothiramKey;
    const saved = cfg.thothiram?.[key];
    const sectionStyle = cfg.sectionStyles?.[`thothiram.${key}`];
    const merged: SectionPageStyle = {
      ...(saved?.formatting ?? {}),
      ...(sectionStyle ?? {}),
      customCanvas:
        sectionStyle?.customCanvas ?? saved?.formatting?.customCanvas,
    };
    return {
      pageNumberPosition: pageNumberPositionFromStyle(merged),
      showPageNumber: showPageNumberFromStyle(merged),
    };
  }
  if (pageId.startsWith("custom-")) {
    const id = pageId.slice("custom-".length);
    const page = cfg.customPages?.find((item) => item.id === id);
    return {
      pageNumberPosition: pageNumberPositionFromStyle(page?.style),
      showPageNumber: showPageNumberFromStyle(page?.style),
    };
  }
  if (pageId === "bio" || /^bio-p\d+$/.test(pageId)) {
    return {
      pageNumberPosition: pageNumberPositionFromStyle(
        cfg.sectionStyles?.biography
      ),
      showPageNumber: showPageNumberFromStyle(cfg.sectionStyles?.biography),
    };
  }
  if (pageId.startsWith("tribute-")) {
    return {
      pageNumberPosition: pageNumberPositionFromStyle(
        cfg.sectionStyles?.tributes
      ),
      showPageNumber: showPageNumberFromStyle(cfg.sectionStyles?.tributes),
    };
  }
  if (pageId.startsWith("extra-")) {
    const rest = pageId.slice("extra-".length);
    const keys = Object.keys(cfg.sectionExtraPages ?? {}).sort(
      (a, b) => b.length - a.length
    );
    for (const sectionKey of keys) {
      const prefix = `${sectionKey}-`;
      if (!rest.startsWith(prefix)) continue;
      const contId = rest.slice(prefix.length);
      const cont = cfg.sectionExtraPages?.[sectionKey]?.find(
        (item) => item.id === contId
      );
      if (cont) {
        return {
          pageNumberPosition: pageNumberPositionFromStyle(cont.formatting),
          showPageNumber: showPageNumberFromStyle(cont.formatting),
        };
      }
    }
  }
  const sectionId = BOOK_PAGE_SECTION[pageId];
  if (sectionId) {
    return {
      pageNumberPosition: pageNumberPositionFromStyle(
        cfg.sectionStyles?.[sectionId]
      ),
      showPageNumber: showPageNumberFromStyle(cfg.sectionStyles?.[sectionId]),
    };
  }
  return {};
}

export function pageNumberPositionForBookPage(
  pageId: string,
  cfg?: KalvettuBookConfig | null
): PageNumberPosition {
  if (!cfg) return "bottom";
  return normalizePageNumberPosition(
    folioStyleForBookPage(pageId, cfg).pageNumberPosition
  );
}

export function showPageNumberForBookPage(
  pageId: string,
  cfg?: KalvettuBookConfig | null
): boolean {
  if (!cfg) return true;
  return normalizeShowPageNumber(
    folioStyleForBookPage(pageId, cfg).showPageNumber
  );
}

export function isSectionVisible(
  cfg: KalvettuBookConfig | null | undefined,
  id: KalvettuSectionId
): boolean {
  const val = cfg?.visibility?.[id];
  return val === undefined ? true : Boolean(val);
}

/** Convert a simple formatted text + image section into a draggable A5 canvas design. */
export function buildSectionDefaultCanvas(opts: {
  heading: string;
  text: string;
  style?: SectionPageStyle;
  lang?: "ta" | "en";
}): BookCoverDesign {
  const style = opts.style;
  const parchmentRef =
    style?.pageTemplateRef ||
    (style?.layoutMode === "parchment" ? ORNATE_PARCHMENT_NEUTRAL : undefined);
  const frame = PARCHMENT_FRAME_GALLERY.find((f) => f.src === parchmentRef);
  const isNeutralParchment = Boolean(parchmentRef) && frame?.neutral !== false;
  const deityRef = isNeutralParchment
    ? style?.deityOverlayRef || undefined
    : undefined;
  const placement: DeityOverlayPlacement =
    style?.deityOverlayPlacement ?? "belowBanner";
  const elements: CoverElement[] = [];
  const showHeading = style?.showHeading !== false && Boolean(opts.heading.trim());
  const fullPageImage =
    style?.layoutMode === "image" || (style?.imageHeightPct ?? 0) >= 90;

  if (isNeutralParchment && showHeading) {
    elements.push({
      id: "sec-heading",
      kind: "text",
      x: 14,
      y: Math.max(
        6,
        (style?.headingOnImageTopPct ?? PARCHMENT_LAYOUT.bannerTopPct) - 2.2
      ),
      w: 72,
      text: opts.heading,
      fontSize: 13,
      color: "#fff8e7",
      bold: true,
      align: "center",
      font: "serif",
      lang: opts.lang,
    });
  } else if (!parchmentRef && showHeading && !fullPageImage) {
    elements.push({
      id: "sec-heading",
      kind: "text",
      x: 8,
      y: 5,
      w: 84,
      text: opts.heading,
      fontSize: 16,
      color: "#6b1d2f",
      bold: true,
      align: "center",
      font: "serif",
      lang: opts.lang,
    });
  }

  const imgRef = parchmentRef ? undefined : style?.imageRef;
  const imgPos = style?.imagePosition ?? "top";
  const imgH = style?.imageHeightPct ?? 22;

  if (imgRef && fullPageImage) {
    elements.push({
      id: "sec-image",
      kind: "image",
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      imageRef: imgRef,
      fit: style?.imageFit ?? "contain",
      rounded: false,
    });
  } else if (imgRef && imgPos === "top") {
    elements.push({
      id: "sec-image",
      kind: "image",
      x: 25,
      y: 13,
      w: 50,
      h: imgH,
      imageRef: imgRef,
      fit: style?.imageFit ?? "contain",
      rounded: true,
    });
  }

  const bodyY = parchmentRef
    ? !deityRef
      ? PARCHMENT_LAYOUT.content.topPctNoDeity
      : placement === "aboveBanner"
        ? PARCHMENT_LAYOUT.content.topPctAboveBanner
        : PARCHMENT_LAYOUT.content.topPctBelowBanner
    : imgRef && fullPageImage
      ? 78
      : imgRef && imgPos === "top"
        ? 15 + imgH
        : 14;

  if (opts.text.trim() || !fullPageImage) {
    elements.push({
      id: "sec-body",
      kind: "text",
      x: parchmentRef ? PARCHMENT_LAYOUT.content.sidePct : 8,
      y: bodyY,
      w: parchmentRef ? 100 - PARCHMENT_LAYOUT.content.sidePct * 2 : 84,
      text: opts.text,
      fontSize: style?.fontSize ?? 12.5,
      color: style?.color ?? "#44403c",
      bold: Boolean(style?.bold),
      italic: Boolean(style?.italic),
      align: style?.align ?? (parchmentRef ? "center" : "left"),
      font: style?.fontFamily ?? "serif",
      lang: opts.lang,
    });
  }

  if (imgRef && !fullPageImage && imgPos !== "top") {
    elements.push({
      id: "sec-image",
      kind: "image",
      x: 25,
      y: Math.max(55, 92 - imgH),
      w: 50,
      h: imgH,
      imageRef: imgRef,
      fit: style?.imageFit ?? "contain",
      rounded: true,
    });
  }

  return {
    useCustom: true,
    bgColor: parchmentRef ? "#f7eedb" : "#fffdf8",
    bgGradientTo: parchmentRef ? "#efe1c6" : "#faf5ea",
    borderColor: "#d6c5a0",
    parchmentRef,
    deityRef,
    deityPlacement: parchmentRef ? placement : undefined,
    deityTopPct: style?.deityOverlayTopPct,
    deityWidthPct: style?.deityOverlayWidthPct,
    pageNumberPosition: style?.pageNumberPosition ?? "bottom",
    showPageNumber: style?.showPageNumber !== false,
    elements,
  };
}

/** Canvas shown in the generator: keep leftover freeform art, else convert the saved page. */
export function buildSectionCanvasForEditor(opts: {
  heading: string;
  text: string;
  style?: SectionPageStyle;
  lang?: "ta" | "en";
}): BookCoverDesign {
  const canvas = opts.style?.customCanvas;
  if (canvas?.elements?.length) {
    return {
      ...canvas,
      useCustom: true,
      parchmentRef: canvas.parchmentRef ?? opts.style?.pageTemplateRef,
      deityRef: canvas.deityRef ?? opts.style?.deityOverlayRef,
      deityPlacement:
        canvas.deityPlacement ??
        opts.style?.deityOverlayPlacement ??
        "belowBanner",
      deityTopPct: canvas.deityTopPct ?? opts.style?.deityOverlayTopPct,
      deityWidthPct: canvas.deityWidthPct ?? opts.style?.deityOverlayWidthPct,
      pageNumberPosition:
        canvas.pageNumberPosition ?? opts.style?.pageNumberPosition ?? "bottom",
      showPageNumber:
        canvas.showPageNumber ?? opts.style?.showPageNumber ?? true,
    };
  }
  const fallback = buildSectionDefaultCanvas(opts);
  return {
    ...fallback,
    pageNumberPosition: opts.style?.pageNumberPosition ?? "bottom",
    showPageNumber: opts.style?.showPageNumber !== false,
  };
}

export interface DeityArtOption {
  id: string;
  label: string;
  tamilLabel: string;
  src: string;
}

export const DEITY_ART_GALLERY: DeityArtOption[] = [
  {
    id: "vinayagar",
    label: "Lord Vinayagar (Ganesha)",
    tamilLabel: "விநாயகர்",
    src: "/kalvettu/deities/vinayagar.svg",
  },
  {
    id: "shiva-lingam",
    label: "Lord Shiva (Shivalingam)",
    tamilLabel: "சிவலிங்கம்",
    src: "/kalvettu/deities/shiva-lingam.svg",
  },
  {
    id: "murugan-vel",
    label: "Lord Murugan (Vel & Peacock)",
    tamilLabel: "முருகன் வேல்",
    src: "/kalvettu/deities/murugan-vel.svg",
  },
  {
    id: "saraswathi-veena",
    label: "Goddess Saraswathi (Veena & Lotus)",
    tamilLabel: "சரஸ்வதி வீணை",
    src: "/kalvettu/deities/saraswathi-veena.svg",
  },
  {
    id: "om-vilakku",
    label: "Om & Kuthu Vilakku",
    tamilLabel: "ஓம் & குத்துவிளக்கு",
    src: "/kalvettu/deities/om-vilakku.svg",
  },
  {
    id: "keethasaram-chariot",
    label: "Keethasaram (Sacred Chakra & Lotus)",
    tamilLabel: "கீதாசாரம்",
    src: "/kalvettu/deities/keethasaram-chariot.svg",
  },
];

export const THOTHIRAM_SECTIONS: {
  key: ThothiramKey;
  code: string;
  title: string;
  tamilTitle: string;
  subtitle: string;
  defaultDeity: string;
  placeholder: string;
}[] = [
  {
    key: "vinayagarThuthi",
    code: "4.1",
    title: "விநாயகர் துதி (Vinayagar Thuthi)",
    tamilTitle: "விநாயகர் துதி",
    subtitle: "Opening Ganesha invocation — insert Vinayagar image if desired.",
    defaultDeity: "/kalvettu/deities/vinayagar.svg",
    placeholder: "வாக்குண்டாம் நல்ல மனமுண்டாம் மாமலராள் நோக்குண்டாம்…",
  },
  {
    key: "panchapuranam",
    code: "4.2",
    title: "பஞ்சபுராணம் (Panchapuranam)",
    tamilTitle: "பஞ்சபுராணம்",
    subtitle: "தேவாரம், திருவாசகம், திருவிசைப்பா, திருப்பல்லாண்டு, பெரியபுராணம்.",
    defaultDeity: "/kalvettu/deities/shiva-lingam.svg",
    placeholder: "Paste பஞ்சபுராணம் verses…",
  },
  {
    key: "vinayagarAgaval",
    code: "4.3",
    title: "விநாயகர் அகவல் (Vinayagar Agaval)",
    tamilTitle: "விநாயகர் அகவல்",
    subtitle: "Avvaiyar's Vinayagar Agaval.",
    defaultDeity: "/kalvettu/deities/vinayagar.svg",
    placeholder: "சீதக் களபச் செந்தாமரைப் பூம்பாதச் சிலம்பு…",
  },
  {
    key: "thiruvasagamSivapuranam",
    code: "4.4",
    title: "திருவாசகம் & சிவபுராணம் (Thiruvasagam + Sivapuranam)",
    tamilTitle: "திருவாசகம் · சிவபுராணம்",
    subtitle: "நமச்சிவாய வாஅழ்க நாதன் தாள் வாழ்க…",
    defaultDeity: "/kalvettu/deities/shiva-lingam.svg",
    placeholder: "Paste திருவாசகம் / சிவபுராணம் verses…",
  },
  {
    key: "thirumurugatruppadai",
    code: "4.5",
    title: "திருமுருகாற்றுப்படை (Thirumurugatruppadai)",
    tamilTitle: "திருமுருகாற்றுப்படை",
    subtitle: "Nakkirar's sacred hymn to Lord Murugan.",
    defaultDeity: "/kalvettu/deities/murugan-vel.svg",
    placeholder: "உலகம் உவப்ப வலன்ஏர்பு திரிதரு…",
  },
  {
    key: "sakalakalavalliMalai",
    code: "4.6",
    title: "சகலகலாவல்லி மாலை (Sakalakalavalli Malai)",
    tamilTitle: "சகலகலாவல்லி மாலை",
    subtitle: "Kumaraguruparar's hymn to Goddess Saraswathi.",
    defaultDeity: "/kalvettu/deities/saraswathi-veena.svg",
    placeholder: "வெண்தாமரைக் கன்றி நின்பதம் தாங்க என் வெள்ளையுள்ளத்…",
  },
  {
    key: "skanthaSashtiKavasam",
    code: "4.7",
    title: "ஸ்கந்த சஷ்டி கவசம் (Skanda Sashti Kavasam)",
    tamilTitle: "ஸ்கந்த சஷ்டி கவசம்",
    subtitle: "Devaraya Swamigal's protective hymn to Lord Murugan — the full kavasam paginates onto A5 leaves automatically.",
    defaultDeity: "/kalvettu/deities/murugan-vel.svg",
    placeholder: "துயில் எழுந்தருளாயோ சண்முகா…",
  },
];

export const LEFT_BIRTH_LABEL_OPTIONS = [
  { value: "மண்ணில்", label: "மண்ணில் (Mannil)" },
  { value: "தாயின் மடியில்", label: "தாயின் மடியில் (Thayin Madiyil)" },
  { value: "பிறப்பு", label: "பிறப்பு (Birth)" },
];

export const RIGHT_PASSING_LABEL_OPTIONS = [
  { value: "விண்ணில்", label: "விண்ணில் (Vinnil)" },
  { value: "இறைவன் மடியில்", label: "இறைவன் மடியில் (Iraivan Madiyil)" },
  { value: "இறைவனடி சேர்ந்தார்", label: "இறைவனடி சேர்ந்தார் (Iraivanadi Sernthar)" },
  { value: "மறைவு", label: "மறைவு (Passing)" },
];

export const DEFAULT_KEETHASARAM_TEXT = `எது நடந்ததோ, அது நன்றாகவே நடந்தது.
எது நடக்கிறதோ, அது நன்றாகவே நடக்கிறது.
எது நடக்க இருக்கிறதோ, அதுவும் நன்றாகவே நடக்கும்.

உன்னுடையதை எதை இழந்தாய், எதற்காக அழுகிறாய்?
எதை நீ கொண்டு வந்தாய், அதை நீ இழப்பதற்கு?
எதை நீ படைத்தாய், அது வீணாவதற்கு?

எதை நீ எடுத்துக் கொண்டாயோ, அது இங்கிருந்தே எடுக்கப்பட்டது.
எதைக் கொடுத்தாயோ, அது இங்கேயே கொடுக்கப்பட்டது.
இன்று உன்னுடையதாய் இருப்பது, நாளை மற்றொருவருடையதாகும்;
மற்றொரு நாள் அது வேறு ஒருவருடையதாகும்.

மாற்றம் என்பது உலகின் நியதி.

— ஸ்ரீமத் பகவத் கீதை (கீதாசாரம்)`;

export function buildDefaultFrontCover(memorial: Memorial): BookCoverDesign {
  const tamilDisplayName = memorial.tamilName?.trim() || memorial.fullName;
  const passingYear = memorial.dateOfPassing
    ? (() => {
        const m = /^(\d{4})/.exec(memorial.dateOfPassing.trim());
        return m?.[1] ?? "";
      })()
    : "";
  const honorific =
    memorial.gender === "female"
      ? "Late Mrs."
      : memorial.gender === "male"
        ? "Late Mr."
        : "Late";

  const elements: CoverElement[] = [
    {
      id: "front-top-img",
      kind: "image",
      x: 5,
      y: 3,
      w: 90,
      h: 48,
      imageRef: "cover-top",
      fit: "contain",
      rounded: true,
    },
    {
      id: "front-lamp-left",
      kind: "image",
      x: 10,
      y: 53,
      w: 14,
      h: 16,
      imageRef: "lamp",
      fit: "contain",
    },
    {
      id: "front-bottom-img",
      kind: "image",
      x: 27,
      y: 53,
      w: 46,
      h: 16,
      imageRef: "cover-bottom",
      fit: "contain",
      rounded: true,
    },
    {
      id: "front-lamp-right",
      kind: "image",
      x: 76,
      y: 53,
      w: 14,
      h: 16,
      imageRef: "lamp",
      fit: "contain",
    },
    {
      id: "front-ta-name",
      kind: "text",
      x: 5,
      y: 72,
      w: 90,
      text: `அமரர் ${tamilDisplayName} அவர்கள்`,
      fontSize: 13,
      color: "#5b1524",
      bold: true,
      align: "center",
      font: "serif",
      lang: "ta",
    },
    {
      id: "front-ta-sub",
      kind: "text",
      x: 5,
      y: 77,
      w: 90,
      text: "சிவபதம் அடைந்தமை குறித்த",
      fontSize: 11,
      color: "#44403c",
      align: "center",
      font: "serif",
      lang: "ta",
    },
    {
      id: "front-ta-title",
      kind: "text",
      x: 5,
      y: 81,
      w: 90,
      text: "நினைவு மலர்",
      fontSize: 20,
      color: "#6b1d2f",
      bold: true,
      align: "center",
      font: "serif",
      lang: "ta",
    },
    {
      id: "front-en-label",
      kind: "text",
      x: 5,
      y: 88,
      w: 90,
      text: "IN LOVING MEMORY OF",
      fontSize: 8.5,
      color: "#78716c",
      align: "center",
      font: "sans",
      lang: "en",
    },
    {
      id: "front-en-name",
      kind: "text",
      x: 5,
      y: 91,
      w: 90,
      text: `${honorific} ${memorial.fullName}${passingYear ? ` · ${passingYear}` : ""}`,
      fontSize: 12,
      color: "#5b1524",
      bold: true,
      align: "center",
      font: "serif",
      lang: "en",
    },
  ];

  return {
    useCustom: false,
    bgColor: "#f7eedb",
    bgGradientTo: "#efe1c6",
    borderColor: "#c9a24b",
    elements,
  };
}

export function buildDefaultBackCover(): BookCoverDesign {
  return {
    useCustom: false,
    pageTitle: "கீதாசாரம்",
    bgColor: "#faf4e6",
    bgGradientTo: "#efe2c6",
    borderColor: "#c9a24b",
    elements: [
      {
        id: "back-deity-art",
        kind: "image",
        x: 35,
        y: 5,
        w: 30,
        h: 15,
        imageRef: "/kalvettu/deities/keethasaram-chariot.svg",
        fit: "contain",
      },
      {
        id: "back-title-ta",
        kind: "text",
        x: 8,
        y: 22,
        w: 84,
        text: "கீதாசாரம்",
        fontSize: 20,
        color: "#6b1d2f",
        bold: true,
        align: "center",
        font: "serif",
        lang: "ta",
      },
      {
        id: "back-title-en",
        kind: "text",
        x: 8,
        y: 28,
        w: 84,
        text: "ESSENCE OF THE BHAGAVAD GITA",
        fontSize: 8.5,
        color: "#856426",
        align: "center",
        font: "sans",
        lang: "en",
      },
      {
        id: "back-body",
        kind: "text",
        x: 8,
        y: 33,
        w: 84,
        text: DEFAULT_KEETHASARAM_TEXT,
        fontSize: 11,
        color: "#3f3832",
        align: "center",
        font: "serif",
        lang: "ta",
      },
    ],
  };
}
