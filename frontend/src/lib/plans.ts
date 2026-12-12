/**
 * Kalvettu plan entitlements — keep in sync with docs/kalvettu-pricing-features.md
 * and backend plan field validation.
 */

export type PlanId = "free" | "family" | "kalvettu" | "legacy";

export type PlanStatus =
  | "active"
  | "pending_payment"
  | "past_due"
  | "cancelled";

export type PaymentMethod = "free" | "bank_transfer" | "card_manual";

export type PlanFeature =
  | "events"
  | "venueSignIn"
  | "whatsappPhotoAttach"
  | "careReview"
  | "familyTreeFull"
  | "multiChildAdd"
  | "portraitDecor"
  | "sectionExpandDefaults"
  | "deathNotice"
  | "funeralVideos"
  | "kalvettuBook"
  | "bookPrint"
  | "pageBackground"
  | "inlineSectionImages"
  | "tributeMediaFull"
  | "mediaBatchUpload"
  | "multiAdmin"
  | "history"
  | "multipleMemorials";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  /** Display price, AUD per memorial / year (Legacy is per year for up to N). */
  priceAud: number;
  priceLabel: string;
  billingNote: string;
  maxMemorials: number;
  maxAdmins: number;
  maxMediaPhotos: number;
  maxTributeImages: number;
  mediaBatchLimit: number;
  features: PlanFeature[];
  highlights: string[];
  recommended?: boolean;
}

export const PLAN_ORDER: PlanId[] = ["free", "family", "kalvettu", "legacy"];

/** Existing memorials with no plan field are treated as full Kalvettu (grandfathered). */
export const DEFAULT_PLAN_FOR_EXISTING: PlanId = "kalvettu";

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "Simple remembrance page",
    priceAud: 0,
    priceLabel: "Free",
    billingNote: "1 memorial · forever",
    maxMemorials: 1,
    maxAdmins: 1,
    maxMediaPhotos: 20,
    maxTributeImages: 1,
    mediaBatchLimit: 5,
    features: ["careReview", "multiChildAdd"],
    highlights: [
      "Public memorial page",
      "Biography & profile photo",
      "Family tree (basic)",
      "Tributes (text + 1 image)",
      "Care gestures",
    ],
  },
  family: {
    id: "family",
    name: "Family",
    tagline: "Active memorial for one family",
    priceAud: 149,
    priceLabel: "A$149 / year",
    billingNote: "Per memorial · billed yearly",
    maxMemorials: 1,
    maxAdmins: 3,
    maxMediaPhotos: 200,
    maxTributeImages: 3,
    mediaBatchLimit: 20,
    features: [
      "events",
      "venueSignIn",
      "whatsappPhotoAttach",
      "careReview",
      "familyTreeFull",
      "multiChildAdd",
      "portraitDecor",
      "sectionExpandDefaults",
      "tributeMediaFull",
      "mediaBatchUpload",
      "multiAdmin",
      "history",
    ],
    highlights: [
      "Everything in Free",
      "Events, RSVP & WhatsApp invites",
      "Venue QR sign-in",
      "Full media gallery & voice/video tributes",
      "Portrait décor & section defaults",
      "Up to 3 admins",
    ],
  },
  kalvettu: {
    id: "kalvettu",
    name: "Kalvettu",
    tagline: "Digital கல்வெட்டு book & print",
    priceAud: 349,
    priceLabel: "A$349 / year",
    billingNote: "Per memorial · billed yearly",
    maxMemorials: 2,
    maxAdmins: 10,
    maxMediaPhotos: 500,
    maxTributeImages: 3,
    mediaBatchLimit: 20,
    recommended: true,
    features: [
      "events",
      "venueSignIn",
      "whatsappPhotoAttach",
      "careReview",
      "familyTreeFull",
      "multiChildAdd",
      "portraitDecor",
      "sectionExpandDefaults",
      "deathNotice",
      "funeralVideos",
      "kalvettuBook",
      "bookPrint",
      "pageBackground",
      "inlineSectionImages",
      "tributeMediaFull",
      "mediaBatchUpload",
      "multiAdmin",
      "history",
      "multipleMemorials",
    ],
    highlights: [
      "Everything in Family",
      "Full Kalvettu book designer",
      "Print / Save as PDF",
      "Death Notice page",
      "Funeral live stream & videos",
      "Page backgrounds & hymn images",
    ],
  },
  legacy: {
    id: "legacy",
    name: "Legacy",
    tagline: "Extended family & community",
    priceAud: 799,
    priceLabel: "A$799 / year",
    billingNote: "Up to 10 memorials · billed yearly",
    maxMemorials: 10,
    maxAdmins: 25,
    maxMediaPhotos: 2000,
    maxTributeImages: 3,
    mediaBatchLimit: 20,
    features: [
      "events",
      "venueSignIn",
      "whatsappPhotoAttach",
      "careReview",
      "familyTreeFull",
      "multiChildAdd",
      "portraitDecor",
      "sectionExpandDefaults",
      "deathNotice",
      "funeralVideos",
      "kalvettuBook",
      "bookPrint",
      "pageBackground",
      "inlineSectionImages",
      "tributeMediaFull",
      "mediaBatchUpload",
      "multiAdmin",
      "history",
      "multipleMemorials",
    ],
    highlights: [
      "Everything in Kalvettu",
      "Up to 10 memorials",
      "Higher media & admin limits",
      "Priority support (when available)",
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

export function planStatusIsUsable(
  status: string | null | undefined
): boolean {
  // Pending bank transfer still unlocks the selected tier so families can set up immediately.
  return status === "active" || status === "pending_payment" || !status;
}

export function featureRequiresPlan(feature: PlanFeature): PlanId {
  for (const id of PLAN_ORDER) {
    if (PLANS[id].features.includes(feature)) return id;
  }
  return "legacy";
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
        description: "Start with the Free remembrance page.",
      },
    ];
  }
  return [
    {
      id: "bank_transfer",
      label: "Bank transfer / PayID",
      description:
        "Pay by bank transfer. Your memorial unlocks now; mark reference with the memorial name.",
    },
    {
      id: "card_manual",
      label: "Card payment (manual)",
      description:
        "We will send a secure card payment link / invoice. Features unlock after you confirm.",
    },
  ];
}

export function bankPaymentDetails() {
  return {
    bankName:
      process.env.NEXT_PUBLIC_PAYMENT_BANK_NAME || "Tamil Marabu (update in env)",
    bsb: process.env.NEXT_PUBLIC_PAYMENT_BSB || "000-000",
    account: process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT || "00000000",
    payId: process.env.NEXT_PUBLIC_PAYMENT_PAYID || "payments@tamilmarabu.com",
    referencePrefix:
      process.env.NEXT_PUBLIC_PAYMENT_REFERENCE_PREFIX || "KALVETTU",
  };
}
