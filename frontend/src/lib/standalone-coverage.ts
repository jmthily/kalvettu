import { isPlanId, type PlanId } from "@/lib/plans";

/** Catalogue feature keys for public packages — keep in sync with backend catalogue v2. */
export const PACKAGE_FEATURES: Record<PlanId, string[]> = {
  free: [
    "publicMemorial",
    "privacyLevels",
    "basicPortrait",
    "tributesWrite",
    "careGestures",
    "bookPreviewBasic",
    "dataExport",
    "basicDeathNotice",
  ],
  family: [
    "publicMemorial",
    "privacyLevels",
    "basicPortrait",
    "tributesWrite",
    "careGestures",
    "bookPreviewBasic",
    "dataExport",
    "basicDeathNotice",
    "portraitDecor",
    "tributeAudioVideo",
    "photoGallery",
    "familyTreeNested",
    "familyInvites",
    "adminPermissions",
    "events",
    "venueSignIn",
    "history",
    "deathNotice",
  ],
  kalvettu: [
    "publicMemorial",
    "privacyLevels",
    "basicPortrait",
    "tributesWrite",
    "careGestures",
    "bookPreviewBasic",
    "dataExport",
    "basicDeathNotice",
    "portraitDecor",
    "tributeAudioVideo",
    "photoGallery",
    "familyTreeNested",
    "familyInvites",
    "adminPermissions",
    "events",
    "venueSignIn",
    "history",
    "deathNotice",
    "kalvettuBook",
    "bookPrint",
    "bookQr",
    "funeralVideos",
    "pageBackground",
    "inlineSectionImages",
  ],
  legacy: [
    "publicMemorial",
    "privacyLevels",
    "basicPortrait",
    "tributesWrite",
    "careGestures",
    "bookPreviewBasic",
    "dataExport",
    "basicDeathNotice",
    "portraitDecor",
    "tributeAudioVideo",
    "photoGallery",
    "familyTreeNested",
    "familyInvites",
    "adminPermissions",
    "events",
    "venueSignIn",
    "history",
    "deathNotice",
    "kalvettuBook",
    "bookPrint",
    "bookQr",
    "funeralVideos",
    "pageBackground",
    "inlineSectionImages",
    "multipleMemorials",
    "sharedStorage",
  ],
};

/** Used when the catalogue response is missing a standalone's feature list. */
export const FALLBACK_STANDALONE_FEATURES: Record<string, string[]> = {
  standalone_death_notice: ["deathNotice"],
  standalone_venue_qr: ["venueSignIn", "events"],
  standalone_event_rsvp: ["events"],
  standalone_gallery_500mb: ["photoGallery"],
  standalone_av_storage_500mb: ["tributeAudioVideo"],
  standalone_book_designer: [
    "kalvettuBook",
    "bookPrint",
    "pageBackground",
    "inlineSectionImages",
  ],
  standalone_legacy_memorial: ["multipleMemorials"],
  standalone_storage_1gb: [],
  standalone_storage_5gb: [],
  standalone_day31_invitation: ["day31Invitation"],
  standalone_anniversary_invitation: ["anniversaryInvitation"],
  standalone_kalvettu_pdf: ["bookPrint"],
  standalone_memorial_book_qr: ["bookQr"],
};

export type StandaloneCoveragePreview = {
  includedInSelectedPackage: boolean;
  alreadyPurchased: boolean;
  payable: boolean;
};

/** Package `events` also covers the 31st-day and anniversary invitation standalones. */
export function featuresSatisfyStandalone(
  productFeatures: string[],
  ownedFeatures: string[]
): boolean {
  if (productFeatures.length === 0) return false;
  return productFeatures.every((feature) => {
    if (ownedFeatures.includes(feature)) return true;
    if (
      (feature === "day31Invitation" || feature === "anniversaryInvitation") &&
      ownedFeatures.includes("events")
    ) {
      return true;
    }
    return false;
  });
}

export function standaloneFeaturesFor(
  productId: string,
  catalogueFeatures?: string[] | null
): string[] {
  if (catalogueFeatures && catalogueFeatures.length > 0) return catalogueFeatures;
  if (catalogueFeatures && catalogueFeatures.length === 0) {
    return FALLBACK_STANDALONE_FEATURES[productId] ?? [];
  }
  return FALLBACK_STANDALONE_FEATURES[productId] ?? [];
}

export function packageFeaturesFor(
  planId: PlanId,
  catalogueByPlan?: Partial<Record<PlanId, string[]>>
): string[] {
  const fromCatalogue = catalogueByPlan?.[planId];
  if (fromCatalogue && fromCatalogue.length > 0) return fromCatalogue;
  return PACKAGE_FEATURES[planId];
}

export function isAlwaysPayableStandalone(features: string[]): boolean {
  return features.length === 0;
}

export function previewStandaloneForPackage(options: {
  productId: string;
  features: string[];
  selectedPackageFeatures: string[];
  alreadyPurchased: boolean;
  active: boolean;
  comingSoon?: boolean;
  quoteOnly?: boolean;
}): StandaloneCoveragePreview {
  const features = standaloneFeaturesFor(options.productId, options.features);
  const alwaysPayable = isAlwaysPayableStandalone(features);
  const includedInSelectedPackage =
    !alwaysPayable &&
    featuresSatisfyStandalone(features, options.selectedPackageFeatures);
  const alreadyPurchased = Boolean(options.alreadyPurchased) && !alwaysPayable;
  const comingSoon = Boolean(options.comingSoon);
  const payable =
    options.active &&
    !comingSoon &&
    !includedInSelectedPackage &&
    !alreadyPurchased;

  return {
    includedInSelectedPackage,
    alreadyPurchased,
    payable: options.quoteOnly ? false : payable,
  };
}

export function featuresFromCataloguePlans(
  plans: Array<Record<string, unknown>> | undefined
): Partial<Record<PlanId, string[]>> {
  const next: Partial<Record<PlanId, string[]>> = {};
  for (const plan of plans ?? []) {
    const id = plan.id ?? plan.packageId;
    if (!isPlanId(id)) continue;
    const features = Array.isArray(plan.features)
      ? plan.features.map((item) => String(item))
      : [];
    if (features.length > 0) next[id] = features;
  }
  return next;
}
