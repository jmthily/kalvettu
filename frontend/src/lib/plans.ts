/**
 * Kalvettu plan helpers — aligned with docs/billing/ and backend catalogue v2 (USD).
 * Backend `/api/billing/catalogue` is authoritative; this mirror is for UX offline/fallback.
 */

export type PlanId = "free" | "family" | "kalvettu" | "legacy";

export type PlanStatus =
  | "active"
  | "pending_payment"
  | "past_due"
  | "cancelled";

export type PaymentMethod = "free" | "stripe" | "bank_transfer" | "card_manual";

export type BillingInterval = "annual" | "one_time";

/** Feature keys kept for existing UI gates (map onto catalogue features). */
export type PlanFeature =
  | "events"
  | "venueSignIn"
  | "whatsappPhotoAttach"
  | "careReview"
  | "familyTreeFull"
  | "multiChildAdd"
  | "portraitDecor"
  | "sectionExpandDefaults"
  | "basicDeathNotice"
  | "deathNotice"
  | "bookQr"
  | "funeralVideos"
  | "kalvettuBook"
  | "bookPrint"
  | "pageBackground"
  | "inlineSectionImages"
  | "tributeMediaFull"
  | "mediaBatchUpload"
  | "multiAdmin"
  | "history"
  | "multipleMemorials"
  | "bookPreviewBasic"
  | "dataExport"
  | "photoGallery";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  nameTa: string;
  tagline: string;
  /** USD major units — annual. */
  priceAnnualUsd: number;
  /** USD major units — one-time fixed term. */
  priceOneTimeUsd: number;
  priceLabelAnnual: string;
  priceLabelOneTime: string;
  billingNoteAnnual: string;
  billingNoteOneTime: string;
  /** One-time hosting years (0 = forever). */
  hostingYears: number;
  maxMemorials: number;
  maxAdmins: number;
  maxMediaPhotos: number;
  maxTributeImages: number;
  maxFamilyTreeMembers: number;
  storageLabel: string;
  mediaBatchLimit: number;
  features: PlanFeature[];
  highlights: string[];
  recommended?: boolean;
  comingSoon?: boolean;
  active: boolean;
}

export const PLAN_ORDER: PlanId[] = ["free", "family", "kalvettu", "legacy"];
/** Public sale packages: Free, Family $49, Kalvettu $99. */
export const PUBLIC_PLAN_ORDER: PlanId[] = ["free", "family", "kalvettu"];

/** Existing memorials with no plan field are treated as full Kalvettu (grandfathered). */
export const DEFAULT_PLAN_FOR_EXISTING: PlanId = "kalvettu";

export const BILLING_FEATURE_FLAGS = {
  legacyPlanEnabled: false,
  stripeCheckoutEnabled: true,
};

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Remembrance",
    nameTa: "நினைவுகள்",
    tagline: "Basic memorial — free forever",
    priceAnnualUsd: 0,
    priceOneTimeUsd: 0,
    priceLabelAnnual: "FREE",
    priceLabelOneTime: "FREE",
    billingNoteAnnual: "Forever",
    billingNoteOneTime: "Forever",
    hostingYears: 0,
    maxMemorials: 1,
    maxAdmins: 1,
    maxMediaPhotos: 0,
    maxTributeImages: 0,
    maxFamilyTreeMembers: 10,
    storageLabel: "Portrait only",
    mediaBatchLimit: 1,
    active: true,
    features: [
      "careReview",
      "multiChildAdd",
      "bookPreviewBasic",
      "dataExport",
      "basicDeathNotice",
    ],
    highlights: [
      "Profile portrait",
      "Life biography",
      "Written tributes",
      "Memorial gestures",
      "Basic death notice",
      "10 family tree members",
      "1 memorial",
    ],
  },
  family: {
    id: "family",
    name: "Family",
    nameTa: "குடும்பம்",
    tagline: "Active family memorial",
    priceAnnualUsd: 19,
    priceOneTimeUsd: 49,
    priceLabelAnnual: "USD 19 / year",
    priceLabelOneTime: "USD 49 once",
    billingNoteAnnual: "Annual · renews until cancelled",
    billingNoteOneTime: "One-time · 10 years hosting · 1 memorial",
    hostingYears: 10,
    maxMemorials: 1,
    maxAdmins: 4,
    maxMediaPhotos: 200,
    maxTributeImages: 3,
    maxFamilyTreeMembers: 250,
    storageLabel: "1 GB",
    mediaBatchLimit: 20,
    active: true,
    features: [
      "events",
      "venueSignIn",
      "whatsappPhotoAttach",
      "careReview",
      "familyTreeFull",
      "multiChildAdd",
      "portraitDecor",
      "sectionExpandDefaults",
      "basicDeathNotice",
      "deathNotice",
      "tributeMediaFull",
      "photoGallery",
      "mediaBatchUpload",
      "multiAdmin",
      "history",
      "bookPreviewBasic",
      "dataExport",
    ],
    highlights: [
      "1 GB storage",
      "200 gallery photos",
      "Voice and video tributes",
      "250 family tree members",
      "3 extra admins",
      "Funeral venue QR",
      "Premium death notice",
      "1 memorial",
    ],
  },
  kalvettu: {
    id: "kalvettu",
    name: "Kalvettu",
    nameTa: "கல்வெட்டு",
    tagline: "Complete digital Kalvettu",
    priceAnnualUsd: 39,
    priceOneTimeUsd: 99,
    priceLabelAnnual: "USD 39 / year",
    priceLabelOneTime: "USD 99 once",
    billingNoteAnnual: "Annual · renews until cancelled",
    billingNoteOneTime: "One-time · 10 years hosting · 1 memorial",
    hostingYears: 10,
    maxMemorials: 1,
    maxAdmins: 11,
    maxMediaPhotos: 500,
    maxTributeImages: 3,
    maxFamilyTreeMembers: 1000,
    storageLabel: "3 GB",
    mediaBatchLimit: 20,
    recommended: true,
    active: true,
    features: [
      "events",
      "venueSignIn",
      "whatsappPhotoAttach",
      "careReview",
      "familyTreeFull",
      "multiChildAdd",
      "portraitDecor",
      "sectionExpandDefaults",
      "basicDeathNotice",
      "deathNotice",
      "funeralVideos",
      "kalvettuBook",
      "bookPrint",
      "bookQr",
      "pageBackground",
      "inlineSectionImages",
      "tributeMediaFull",
      "photoGallery",
      "mediaBatchUpload",
      "multiAdmin",
      "history",
      "bookPreviewBasic",
      "dataExport",
    ],
    highlights: [
      "Complete digital Kalvettu",
      "3 GB storage",
      "500 gallery photos",
      "1,000 family tree members",
      "10 extra admins",
      "Digital memorial book",
      "PDF from Kalvettu",
      "Print-ready PDF",
      "Permanent memorial QR",
      "1 memorial",
    ],
  },
  legacy: {
    id: "legacy",
    name: "Legacy",
    nameTa: "பாரம்பரியம்",
    tagline: "Family heritage (coming soon)",
    priceAnnualUsd: 79,
    priceOneTimeUsd: 299,
    priceLabelAnnual: "USD 79 / year",
    priceLabelOneTime: "USD 299 once",
    billingNoteAnnual: "Annual · up to 5 memorials · 10 GB shared",
    billingNoteOneTime: "One-time · 10 years · 5 memorials · 10 GB shared",
    hostingYears: 10,
    maxMemorials: 5,
    maxAdmins: 26,
    maxMediaPhotos: 2000,
    maxTributeImages: 3,
    maxFamilyTreeMembers: 5000,
    storageLabel: "10 GB shared",
    mediaBatchLimit: 20,
    comingSoon: !BILLING_FEATURE_FLAGS.legacyPlanEnabled,
    active: BILLING_FEATURE_FLAGS.legacyPlanEnabled,
    features: [
      "events",
      "venueSignIn",
      "whatsappPhotoAttach",
      "careReview",
      "familyTreeFull",
      "multiChildAdd",
      "portraitDecor",
      "sectionExpandDefaults",
      "basicDeathNotice",
      "deathNotice",
      "funeralVideos",
      "kalvettuBook",
      "bookPrint",
      "bookQr",
      "pageBackground",
      "inlineSectionImages",
      "tributeMediaFull",
      "photoGallery",
      "mediaBatchUpload",
      "multiAdmin",
      "history",
      "multipleMemorials",
      "bookPreviewBasic",
      "dataExport",
    ],
    highlights: [
      "Everything in Kalvettu",
      "Up to 5 memorials",
      "Shared 10 GB storage",
      "Coming soon — not available yet",
    ],
  },
};

export function isPlanId(value: unknown): value is PlanId {
  return (
    value === "free" ||
    value === "family" ||
    value === "kalvettu" ||
    value === "legacy"
  );
}

export function resolvePlanId(
  plan: string | null | undefined,
  options?: { grandfather?: boolean }
): PlanId {
  if (isPlanId(plan)) return plan;
  if (options?.grandfather === false) return "free";
  return DEFAULT_PLAN_FOR_EXISTING;
}

export function getPlan(plan: string | null | undefined): PlanDefinition {
  return PLANS[resolvePlanId(plan)];
}

export function planHasFeature(
  plan: string | null | undefined,
  feature: PlanFeature
): boolean {
  return getPlan(plan).features.includes(feature);
}

/** Catalogue keys that unlock each UI plan feature. */
const PLAN_FEATURE_CATALOGUE_KEYS: Record<PlanFeature, readonly string[]> = {
  events: ["events", "day31Invitation", "anniversaryInvitation"],
  venueSignIn: ["venueSignIn"],
  whatsappPhotoAttach: ["events"],
  careReview: ["careGestures"],
  familyTreeFull: ["familyTreeNested"],
  multiChildAdd: [],
  portraitDecor: ["portraitDecor"],
  sectionExpandDefaults: ["portraitDecor"],
  basicDeathNotice: ["basicDeathNotice", "deathNotice"],
  deathNotice: ["deathNotice"],
  bookQr: ["bookQr"],
  funeralVideos: ["funeralVideos"],
  kalvettuBook: ["kalvettuBook"],
  bookPrint: ["bookPrint"],
  pageBackground: ["pageBackground"],
  inlineSectionImages: ["inlineSectionImages"],
  tributeMediaFull: ["tributeAudioVideo"],
  mediaBatchUpload: ["photoGallery"],
  multiAdmin: ["adminPermissions"],
  history: ["history"],
  multipleMemorials: ["multipleMemorials"],
  bookPreviewBasic: ["bookPreviewBasic", "kalvettuBook"],
  dataExport: ["dataExport"],
  photoGallery: ["photoGallery"],
};

export function featuresIncludePlanFeature(
  features: string[] | null | undefined,
  feature: PlanFeature
): boolean {
  if (!Array.isArray(features)) return false;
  const keys = PLAN_FEATURE_CATALOGUE_KEYS[feature];
  if (keys.length === 0) return true;
  return keys.some((key) => features.includes(key));
}

export type MemorialAccess = {
  plan?: string | null;
  planStatus?: string | null;
  grandfathered?: boolean | null;
  features?: string[] | null;
};

/**
 * Paid features stay locked until entitlements include them.
 * Unpaid Stripe packages keep Remembrance access only.
 */
export function memorialHasFeature(
  memorial: MemorialAccess | null | undefined,
  feature: PlanFeature,
  entitlementFeatures?: string[] | null
): boolean {
  const features = Array.isArray(entitlementFeatures)
    ? entitlementFeatures
    : memorial?.features;
  if (Array.isArray(features)) {
    return featuresIncludePlanFeature(features, feature);
  }
  if (
    memorial?.planStatus === "pending_payment" &&
    !memorial.grandfathered &&
    memorial.plan &&
    memorial.plan !== "free"
  ) {
    return PLANS.free.features.includes(feature);
  }
  return planHasFeature(memorial?.plan, feature);
}

export function planStatusIsUsable(
  status: string | null | undefined
): boolean {
  return status === "active" || status === "pending_payment" || !status;
}

export function featureRequiresPlan(feature: PlanFeature): PlanId {
  for (const id of PLAN_ORDER) {
    const def = PLANS[id];
    if (!def.active && def.comingSoon) continue;
    if (def.features.includes(feature)) return id;
  }
  return "kalvettu";
}

export function paymentMethodsForPlan(plan: PlanId): {
  id: PaymentMethod;
  label: string;
  description: string;
}[] {
  if (plan === "free") {
    return [
      {
        id: "free",
        label: "No payment needed",
        description:
          "Start with Remembrance — a basic memorial, free forever.",
      },
    ];
  }
  if (plan === "legacy" && !BILLING_FEATURE_FLAGS.legacyPlanEnabled) {
    return [];
  }
  return [
    {
      id: "stripe",
      label: "Stripe",
      description:
        "Pay securely with Stripe Checkout. Cards, Apple Pay, and Google Pay are available where Stripe supports them.",
    },
  ];
}

export function formatPriceMinor(priceMinor: number, currency = "USD"): string {
  if (priceMinor === 0) return "FREE";
  const major = priceMinor / 100;
  const formatted =
    major % 1 === 0 ? major.toFixed(0) : major.toFixed(2);
  return currency === "USD" ? `USD ${formatted}` : `${currency} ${formatted}`;
}

export function planPriceLabel(
  plan: PlanId | PlanDefinition,
  interval: BillingInterval = "one_time"
): string {
  const def = typeof plan === "string" ? getPlan(plan) : plan;
  if (def.id === "free") return def.priceLabelOneTime;
  return interval === "annual"
    ? def.priceLabelAnnual
    : def.priceLabelOneTime;
}

export function planBillingNote(
  plan: PlanId | PlanDefinition,
  interval: BillingInterval = "one_time"
): string {
  const def = typeof plan === "string" ? getPlan(plan) : plan;
  if (def.id === "free") return def.billingNoteOneTime;
  return interval === "annual"
    ? def.billingNoteAnnual
    : def.billingNoteOneTime;
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "annual" || value === "one_time";
}
