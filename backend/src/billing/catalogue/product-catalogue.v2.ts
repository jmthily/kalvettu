/**
 * Versioned product catalogue v2 — USD annual + one-time + standalones.
 * Supersedes provisional AUD v1. Purchased entitlements retain their catalogueVersion.
 * Prices/limits are draft until product approval; change by shipping a new version.
 */

export const CATALOGUE_VERSION = 'v2';

export type PlanId = 'free' | 'family' | 'kalvettu' | 'legacy';

export type BillingModel =
  | 'FREE_FOREVER'
  | 'ANNUAL_SUBSCRIPTION'
  | 'ONE_TIME_FIXED_TERM'
  | 'ONE_TIME_SERVICE'
  | 'PER_EVENT'
  | 'STORAGE_ADDON'
  | 'HOSTING_EXTENSION'
  | 'PHYSICAL_PRODUCT'
  | 'COMPLIMENTARY';

export type FeatureKey =
  | 'publicMemorial'
  | 'privacyLevels'
  | 'basicPortrait'
  | 'portraitDecor'
  | 'tributesWrite'
  | 'tributeAudioVideo'
  | 'photoGallery'
  | 'careGestures'
  | 'familyTreeNested'
  | 'familyInvites'
  | 'adminPermissions'
  | 'events'
  | 'venueSignIn'
  | 'history'
  | 'bookPreviewBasic'
  | 'kalvettuBook'
  | 'bookPrint'
  | 'bookQr'
  | 'basicDeathNotice'
  | 'deathNotice'
  | 'day31Invitation'
  | 'anniversaryInvitation'
  | 'funeralVideos'
  | 'pageBackground'
  | 'inlineSectionImages'
  | 'dataExport'
  | 'multipleMemorials'
  | 'sharedStorage';

export type HostingStatus =
  | 'ACTIVE'
  | 'GRACE'
  | 'READ_ONLY'
  | 'RECOVERY'
  | 'ARCHIVED';

export type ProductKind = 'package' | 'standalone';

export interface PlanLimits {
  memorialSlots: number;
  storageBytes: number;
  galleryPhotos: number;
  tributeImages: number;
  familyTreeMembers: number;
  /** Extra admins beyond the owning account (0 = owner only). */
  extraAdmins: number;
  mediaBatchLimit: number;
}

export interface ProductPrice {
  billingModel: BillingModel;
  /** Integer minor units (cents). */
  priceMinor: number;
  /** Hosting / validity years when fixed-term (packages). */
  hostingYears?: number;
  /** Validity in days when more precise (standalones). */
  validityDays?: number;
  stripePriceId?: string;
  labelEn?: string;
  labelTa?: string;
}

export interface CatalogueProduct {
  productId: string;
  kind: ProductKind;
  /** Package tier when kind=package. */
  packageId?: PlanId;
  nameEn: string;
  nameTa: string;
  descriptionEn: string;
  descriptionTa: string;
  currency: 'USD';
  billingModels: BillingModel[];
  /** Annual and/or one-time (packages). Standalones usually one price entry. */
  prices: {
    annual?: ProductPrice;
    oneTime?: ProductPrice;
  };
  limits?: PlanLimits;
  /** Partial limits merged into effective entitlements (standalones / add-ons). */
  limitDelta?: Partial<PlanLimits>;
  features: FeatureKey[];
  active: boolean;
  comingSoon?: boolean;
  /** Show “from $X” rather than a fixed price. */
  priceFrom?: boolean;
  /** Physical / ops work priced by quotation. */
  quoteOnly?: boolean;
  displayOrder: number;
  recommended?: boolean;
  stripeProductId?: string;
  /** Countries; empty = all. */
  applicableCountries?: string[];
  promotionalEligible?: boolean;
}

export interface ProductCatalogueV2 {
  version: typeof CATALOGUE_VERSION;
  effectiveDate: string;
  currency: 'USD';
  featureFlags: {
    legacyPlanEnabled: boolean;
    stripeCheckoutEnabled: boolean;
    automaticMediaDeletionEnabled: boolean;
  };
  /** Draft lifecycle defaults (Build 5 enforces). */
  lifecycle: {
    gracePeriodDays: number;
    recoveryPeriodDays: number;
    expiryNoticeDays: number[];
  };
  /** Draft upgrade credit policy (Build 5 may refine). */
  upgradeCredit: {
    fullCreditWithinDays: number;
    neverShortenHostingWithoutConsent: boolean;
  };
  products: CatalogueProduct[];
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

/** Free forever — basic remembrance only. */
export const FREE_FEATURES: FeatureKey[] = [
  'publicMemorial',
  'privacyLevels',
  'basicPortrait',
  'tributesWrite',
  'careGestures',
  'bookPreviewBasic',
  'dataExport',
  'basicDeathNotice',
];

export const FAMILY_FEATURES: FeatureKey[] = [
  ...FREE_FEATURES,
  'portraitDecor',
  'tributeAudioVideo',
  'photoGallery',
  'familyTreeNested',
  'familyInvites',
  'adminPermissions',
  'events',
  'venueSignIn',
  'history',
  'basicDeathNotice',
  'deathNotice',
];

export const KALVETTU_FEATURES: FeatureKey[] = [
  ...FAMILY_FEATURES,
  'kalvettuBook',
  'bookPrint',
  'bookQr',
  'deathNotice',
  'funeralVideos',
  'pageBackground',
  'inlineSectionImages',
];

export const LEGACY_FEATURES: FeatureKey[] = [
  ...KALVETTU_FEATURES,
  'multipleMemorials',
  'sharedStorage',
];

export const FREE_LIMITS: PlanLimits = {
  memorialSlots: 1,
  storageBytes: 25 * MB, // basic portrait only
  galleryPhotos: 0,
  tributeImages: 0,
  familyTreeMembers: 10,
  extraAdmins: 0,
  mediaBatchLimit: 1,
};

export const FAMILY_LIMITS: PlanLimits = {
  memorialSlots: 1,
  storageBytes: 1 * GB,
  galleryPhotos: 200,
  tributeImages: 3,
  familyTreeMembers: 250,
  extraAdmins: 3,
  mediaBatchLimit: 20,
};

export const KALVETTU_LIMITS: PlanLimits = {
  memorialSlots: 1,
  storageBytes: 3 * GB,
  galleryPhotos: 500,
  tributeImages: 3,
  familyTreeMembers: 1000,
  extraAdmins: 10,
  mediaBatchLimit: 20,
};

export const LEGACY_LIMITS: PlanLimits = {
  memorialSlots: 5,
  storageBytes: 10 * GB, // shared across memorials
  galleryPhotos: 2000,
  tributeImages: 3,
  familyTreeMembers: 5000,
  extraAdmins: 25,
  mediaBatchLimit: 20,
};

export const PRODUCT_CATALOGUE_V2: ProductCatalogueV2 = {
  version: CATALOGUE_VERSION,
  effectiveDate: '2026-12-12',
  currency: 'USD',
  featureFlags: {
    legacyPlanEnabled: false,
    stripeCheckoutEnabled: true,
    automaticMediaDeletionEnabled: false,
  },
  lifecycle: {
    gracePeriodDays: 30,
    recoveryPeriodDays: 365,
    expiryNoticeDays: [30, 7, 0],
  },
  upgradeCredit: {
    fullCreditWithinDays: 365,
    neverShortenHostingWithoutConsent: true,
  },
  products: [
    {
      productId: 'pkg_free',
      kind: 'package',
      packageId: 'free',
      nameEn: 'Remembrance',
      nameTa: 'நினைவுகள்',
      descriptionEn: 'Basic memorial — free forever',
      descriptionTa: 'அடிப்படை நினைவு — எப்போதும் இலவசம்.',
      currency: 'USD',
      billingModels: ['FREE_FOREVER'],
      prices: {
        oneTime: {
          billingModel: 'FREE_FOREVER',
          priceMinor: 0,
          hostingYears: 0,
          labelEn: 'FREE · Forever',
          labelTa: 'இலவசம் · எப்போதும்',
        },
      },
      limits: FREE_LIMITS,
      features: FREE_FEATURES,
      active: true,
      displayOrder: 1,
    },
    {
      productId: 'pkg_family',
      kind: 'package',
      packageId: 'family',
      nameEn: 'Family',
      nameTa: 'குடும்பம்',
      descriptionEn: 'Active family memorial',
      descriptionTa: 'கேலரி, ஒலி/காணொளி, நிகழ்வுகள், இட QR, மரண அறிவிப்பு.',
      currency: 'USD',
      billingModels: ['ONE_TIME_FIXED_TERM'],
      prices: {
        annual: {
          billingModel: 'ANNUAL_SUBSCRIPTION',
          priceMinor: 1900,
          hostingYears: 1,
          labelEn: 'USD 19 / year',
          labelTa: 'ஆண்டுக்கு USD 19',
        },
        oneTime: {
          billingModel: 'ONE_TIME_FIXED_TERM',
          priceMinor: 4900,
          hostingYears: 10,
          labelEn: 'USD 49 once · 10 years',
          labelTa: 'ஒருமுறை USD 49 · 10 ஆண்டுகள்',
        },
      },
      limits: FAMILY_LIMITS,
      features: FAMILY_FEATURES,
      active: true,
      displayOrder: 2,
    },
    {
      productId: 'pkg_kalvettu',
      kind: 'package',
      packageId: 'kalvettu',
      nameEn: 'Kalvettu',
      nameTa: 'கல்வெட்டு',
      descriptionEn: 'Complete digital Kalvettu',
      descriptionTa: 'முழு டிஜிட்டல் கல்வெட்டு.',
      currency: 'USD',
      billingModels: ['ONE_TIME_FIXED_TERM'],
      prices: {
        annual: {
          billingModel: 'ANNUAL_SUBSCRIPTION',
          priceMinor: 3900,
          hostingYears: 1,
          labelEn: 'USD 39 / year',
          labelTa: 'ஆண்டுக்கு USD 39',
        },
        oneTime: {
          billingModel: 'ONE_TIME_FIXED_TERM',
          priceMinor: 9900,
          hostingYears: 10,
          labelEn: 'USD 99 once · 10 years',
          labelTa: 'ஒருமுறை USD 99 · 10 ஆண்டுகள்',
        },
      },
      limits: KALVETTU_LIMITS,
      features: KALVETTU_FEATURES,
      active: true,
      displayOrder: 3,
      recommended: true,
    },
    {
      productId: 'pkg_legacy',
      kind: 'package',
      packageId: 'legacy',
      nameEn: 'Legacy',
      nameTa: 'பாரம்பரியம்',
      descriptionEn:
        'Up to 5 memorials with 10 GB shared storage (coming soon).',
      descriptionTa: '5 நினைவுகள் · பகிர்ந்த 10 GB (விரைவில்).',
      currency: 'USD',
      billingModels: ['ANNUAL_SUBSCRIPTION', 'ONE_TIME_FIXED_TERM'],
      prices: {
        annual: {
          billingModel: 'ANNUAL_SUBSCRIPTION',
          priceMinor: 7900,
          hostingYears: 1,
          labelEn: 'USD 79 / year',
          labelTa: 'ஆண்டுக்கு USD 79',
        },
        oneTime: {
          billingModel: 'ONE_TIME_FIXED_TERM',
          priceMinor: 29900,
          hostingYears: 10,
          labelEn: 'USD 299 once · 10 years',
          labelTa: 'ஒருமுறை USD 299 · 10 ஆண்டுகள்',
        },
      },
      limits: LEGACY_LIMITS,
      features: LEGACY_FEATURES,
      active: false,
      comingSoon: true,
      displayOrder: 4,
    },
    // —— Standalones (enable when operational; checkout in Build 3) ——
    {
      productId: 'standalone_death_notice',
      kind: 'standalone',
      nameEn: 'Premium death notice',
      nameTa: 'பிரீமியம் மரண அறிவிப்பு',
      descriptionEn:
        'Newspaper name, notice photos or PDF, one announcement, 90 days.',
      descriptionTa:
        'செய்தித்தாள் பெயர், அறிவிப்பு படங்கள் அல்லது PDF. ஒரு அறிவிப்பு, 90 நாட்கள்.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 999,
          validityDays: 90,
        },
      },
      features: ['deathNotice'],
      active: false,
      comingSoon: true,
      displayOrder: 20,
    },
    {
      productId: 'standalone_venue_qr',
      kind: 'standalone',
      nameEn: 'Venue QR attendance',
      nameTa: 'இட QR வருகை',
      descriptionEn: 'One event.',
      descriptionTa: 'ஒரு நிகழ்வு.',
      currency: 'USD',
      billingModels: ['PER_EVENT'],
      prices: {
        oneTime: {
          billingModel: 'PER_EVENT',
          priceMinor: 999,
          validityDays: 90,
        },
      },
      features: ['venueSignIn', 'events'],
      active: false,
      comingSoon: true,
      displayOrder: 21,
    },
    {
      productId: 'standalone_event_rsvp',
      kind: 'standalone',
      nameEn: 'Event invitation and RSVP',
      nameTa: 'நிகழ்வு அழைப்பு மற்றும் RSVP',
      descriptionEn: 'One event.',
      descriptionTa: 'ஒரு நிகழ்வு.',
      currency: 'USD',
      billingModels: ['PER_EVENT'],
      prices: {
        oneTime: {
          billingModel: 'PER_EVENT',
          priceMinor: 499,
          validityDays: 90,
        },
      },
      features: ['events'],
      active: false,
      comingSoon: true,
      displayOrder: 22,
    },
    {
      productId: 'standalone_gallery_500mb',
      kind: 'standalone',
      nameEn: 'Photo gallery, 500 MB',
      nameTa: 'புகைப்பட கேலரி, 500 MB',
      descriptionEn: '1 year gallery access with 500 MB storage.',
      descriptionTa: '1 ஆண்டு · 500 MB.',
      currency: 'USD',
      billingModels: ['STORAGE_ADDON'],
      prices: {
        oneTime: {
          billingModel: 'STORAGE_ADDON',
          priceMinor: 999,
          validityDays: 365,
        },
      },
      limitDelta: {
        storageBytes: 500 * MB,
        galleryPhotos: 200,
        tributeImages: 3,
        mediaBatchLimit: 10,
      },
      features: ['photoGallery'],
      active: false,
      comingSoon: true,
      displayOrder: 23,
    },
    {
      productId: 'standalone_av_storage_500mb',
      kind: 'standalone',
      nameEn: 'Audio/video tribute storage, 500 MB',
      nameTa: 'ஒலி/காணொளி சேமிப்பு, 500 MB',
      descriptionEn: '1 year AV tribute storage.',
      descriptionTa: '1 ஆண்டு ஒலி/காணொளி.',
      currency: 'USD',
      billingModels: ['STORAGE_ADDON'],
      prices: {
        oneTime: {
          billingModel: 'STORAGE_ADDON',
          priceMinor: 1499,
          validityDays: 365,
        },
      },
      limitDelta: {
        storageBytes: 500 * MB,
        tributeImages: 3,
      },
      features: ['tributeAudioVideo'],
      active: false,
      comingSoon: true,
      displayOrder: 24,
    },
    {
      productId: 'standalone_book_designer',
      kind: 'standalone',
      nameEn: 'Kalvettu book designer',
      nameTa: 'கல்வெட்டு புத்தக வடிவமைப்பாளர்',
      descriptionEn: 'Full book designer. One-time.',
      descriptionTa: 'முழு புத்தக வடிவமைப்பு. ஒருமுறை.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 4999,
        },
      },
      features: [
        'kalvettuBook',
        'bookPrint',
        'pageBackground',
        'inlineSectionImages',
      ],
      active: false,
      comingSoon: true,
      displayOrder: 25,
    },
    {
      productId: 'standalone_legacy_memorial',
      kind: 'standalone',
      nameEn: 'Additional Legacy memorial',
      nameTa: 'கூடுதல் Legacy நினைவு',
      descriptionEn: 'Extra memorial slot for Legacy (1 year).',
      descriptionTa: 'கூடுதல் நினைவு இடம் (1 ஆண்டு).',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 1999,
          validityDays: 365,
        },
      },
      limitDelta: { memorialSlots: 1 },
      features: ['multipleMemorials'],
      active: false,
      comingSoon: true,
      displayOrder: 26,
    },
    {
      productId: 'standalone_storage_1gb',
      kind: 'standalone',
      nameEn: 'Additional 1 GB storage',
      nameTa: 'கூடுதல் 1 GB சேமிப்பு',
      descriptionEn: '1 year extra storage.',
      descriptionTa: '1 ஆண்டு கூடுதல் சேமிப்பு.',
      currency: 'USD',
      billingModels: ['STORAGE_ADDON'],
      prices: {
        oneTime: {
          billingModel: 'STORAGE_ADDON',
          priceMinor: 999,
          validityDays: 365,
        },
      },
      limitDelta: { storageBytes: 1 * GB },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 27,
    },
    {
      productId: 'standalone_storage_5gb',
      kind: 'standalone',
      nameEn: 'Additional 5 GB storage',
      nameTa: 'கூடுதல் 5 GB சேமிப்பு',
      descriptionEn: '1 year extra storage.',
      descriptionTa: '1 ஆண்டு கூடுதல் சேமிப்பு.',
      currency: 'USD',
      billingModels: ['STORAGE_ADDON'],
      prices: {
        oneTime: {
          billingModel: 'STORAGE_ADDON',
          priceMinor: 2999,
          validityDays: 365,
        },
      },
      limitDelta: { storageBytes: 5 * GB },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 28,
    },
    {
      productId: 'standalone_day31_invitation',
      kind: 'standalone',
      nameEn: '31st-day remembrance invitation',
      nameTa: '31ஆம் நாள் நினைவு அழைப்பு',
      descriptionEn: 'One 31st-day remembrance event.',
      descriptionTa: 'ஒரு 31ஆம் நாள் நினைவு நிகழ்வு.',
      currency: 'USD',
      billingModels: ['PER_EVENT'],
      prices: {
        oneTime: {
          billingModel: 'PER_EVENT',
          priceMinor: 499,
          validityDays: 90,
        },
      },
      features: ['day31Invitation'],
      active: false,
      comingSoon: true,
      displayOrder: 29,
    },
    {
      productId: 'standalone_anniversary_invitation',
      kind: 'standalone',
      nameEn: 'Annual remembrance invitation',
      nameTa: 'ஆண்டு நினைவு அழைப்பு',
      descriptionEn: 'One annual remembrance event.',
      descriptionTa: 'ஒரு ஆண்டு நினைவு நிகழ்வு.',
      currency: 'USD',
      billingModels: ['PER_EVENT'],
      prices: {
        oneTime: {
          billingModel: 'PER_EVENT',
          priceMinor: 499,
          validityDays: 90,
        },
      },
      features: ['anniversaryInvitation'],
      active: false,
      comingSoon: true,
      displayOrder: 30,
    },
    {
      productId: 'standalone_voice_death_notice',
      kind: 'standalone',
      nameEn: 'Voice-enabled death notice upgrade',
      nameTa: 'குரல் மரண அறிவிப்பு மேம்பாடு',
      descriptionEn: 'Add a voice recording to the death notice. 90 days.',
      descriptionTa: 'மரண அறிவிப்பில் குரல் பதிவு. 90 நாட்கள்.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 499,
          validityDays: 90,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 31,
    },
    {
      productId: 'standalone_bilingual_death_notice',
      kind: 'standalone',
      nameEn: 'Bilingual death notice – Tamil and English',
      nameTa: 'இருமொழி மரண அறிவிப்பு – தமிழ் மற்றும் ஆங்கிலம்',
      descriptionEn: 'Tamil and English death notice. 90 days.',
      descriptionTa: 'தமிழ் மற்றும் ஆங்கில மரண அறிவிப்பு. 90 நாட்கள்.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 499,
          validityDays: 90,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 32,
    },
    {
      productId: 'standalone_memorial_qr_poster',
      kind: 'standalone',
      nameEn: 'Memorial QR code with downloadable poster',
      nameTa: 'நினைவு QR மற்றும் பதிவிறக்க சுவரொட்டி',
      descriptionEn: 'Memorial QR code and a downloadable poster. One-time.',
      descriptionTa: 'நினைவு QR மற்றும் சுவரொட்டி. ஒருமுறை.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 999,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 33,
    },
    {
      productId: 'standalone_tribute_cards',
      kind: 'standalone',
      nameEn: 'Printable memorial tribute cards',
      nameTa: 'அச்சிடக்கூடிய நினைவு அஞ்சலி அட்டைகள்',
      descriptionEn: 'Printable tribute cards. One-time.',
      descriptionTa: 'அச்சிடக்கூடிய அஞ்சலி அட்டைகள். ஒருமுறை.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 499,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 34,
    },
    {
      productId: 'standalone_kalvettu_pdf',
      kind: 'standalone',
      nameEn: 'Print-ready PDF',
      nameTa: 'அச்சுக்குத் தயாரான PDF',
      descriptionEn: 'Download a print-ready Kalvettu PDF. One-time.',
      descriptionTa: 'அச்சுக்குத் தயாரான கல்வெட்டு PDF. ஒருமுறை.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 1999,
        },
      },
      features: ['bookPrint'],
      active: false,
      comingSoon: true,
      displayOrder: 35,
    },
    {
      productId: 'standalone_memorial_book_qr',
      kind: 'standalone',
      nameEn: 'Memorial book QR',
      nameTa: 'நினைவு புத்தக QR',
      descriptionEn: 'QR code that opens the online Kalvettu book. One-time.',
      descriptionTa: 'ஆன்லைன் கல்வெட்டு புத்தகத்தைத் திறக்கும் QR. ஒருமுறை.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 999,
        },
      },
      features: ['bookQr'],
      active: false,
      comingSoon: true,
      displayOrder: 36,
    },
    {
      productId: 'standalone_memorial_slideshow',
      kind: 'standalone',
      nameEn: 'Memorial slideshow',
      nameTa: 'நினைவு படக்காட்சி',
      descriptionEn: 'Memorial photo slideshow. One-time.',
      descriptionTa: 'நினைவு புகைப்பட காட்சி. ஒருமுறை.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 1999,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      priceFrom: true,
      displayOrder: 37,
    },
    {
      productId: 'standalone_family_tree_250',
      kind: 'standalone',
      nameEn: 'Additional 250 family tree members',
      nameTa: 'கூடுதல் 250 குடும்ப மர உறுப்பினர்கள்',
      descriptionEn: 'Add 250 family tree members for 10 years.',
      descriptionTa: '10 ஆண்டுகளுக்கு கூடுதல் 250 உறுப்பினர்கள்.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 999,
          validityDays: 3650,
        },
      },
      limitDelta: { familyTreeMembers: 250 },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 38,
    },
    {
      productId: 'physical_kalvettu_book',
      kind: 'standalone',
      nameEn: 'Physical Kalvettu book printing',
      nameTa: 'அச்சிட்ட கல்வெட்டு புத்தகம்',
      descriptionEn: 'Traditional Tamil Kalvettu printing, quoted per book.',
      descriptionTa: 'பாரம்பரிய கல்வெட்டு அச்சு, புத்தகத்திற்கு விலைப்புள்ளி.',
      currency: 'USD',
      billingModels: ['PHYSICAL_PRODUCT'],
      prices: {
        oneTime: {
          billingModel: 'PHYSICAL_PRODUCT',
          priceMinor: 0,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      quoteOnly: true,
      displayOrder: 39,
    },
    {
      productId: 'physical_memorial_qr_plaque',
      kind: 'standalone',
      nameEn: 'Physical memorial QR plaque',
      nameTa: 'நினைவு QR பலகை',
      descriptionEn: 'Physical memorial QR plaque. Per plaque.',
      descriptionTa: 'நினைவு QR பலகை. ஒரு பலகைக்கு.',
      currency: 'USD',
      billingModels: ['PHYSICAL_PRODUCT'],
      prices: {
        oneTime: {
          billingModel: 'PHYSICAL_PRODUCT',
          priceMinor: 1999,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      priceFrom: true,
      displayOrder: 40,
    },
    {
      productId: 'assisted_memorial_creation',
      kind: 'standalone',
      nameEn: 'Personalised memorial creation',
      nameTa: 'தனிப்பயன் நினைவு உருவாக்கம்',
      descriptionEn: 'Professional help creating a memorial.',
      descriptionTa: 'நினைவை உருவாக்க தொழில்முறை உதவி.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 2999,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 41,
    },
    {
      productId: 'assisted_book_design',
      kind: 'standalone',
      nameEn: 'Personalised book design',
      nameTa: 'தனிப்பயன் புத்தக வடிவமைப்பு',
      descriptionEn: 'Professional help designing a memorial book.',
      descriptionTa: 'நினைவு புத்தகத்தை வடிவமைக்க தொழில்முறை உதவி.',
      currency: 'USD',
      billingModels: ['ONE_TIME_SERVICE'],
      prices: {
        oneTime: {
          billingModel: 'ONE_TIME_SERVICE',
          priceMinor: 4999,
        },
      },
      features: [],
      active: false,
      comingSoon: true,
      displayOrder: 42,
    },
  ],
};

/** Cached package snapshot shape on ProfileRecord (back-compat + display). */
export interface EntitlementSnapshot {
  planId: PlanId;
  catalogueVersion: string;
  currency: 'USD' | 'AUD';
  priceMinor: number;
  hostingYears: number;
  limits: PlanLimits;
  features: FeatureKey[];
  source:
    | 'purchase'
    | 'complimentary'
    | 'grandfather'
    | 'free_signup'
    | 'composed';
  grantedAt: string;
  reason?: string;
  billingModel?: BillingModel;
  productId?: string;
}

export type BillingInterval = 'annual' | 'one_time';

export function getPackageProduct(
  catalogue: ProductCatalogueV2,
  planId: PlanId,
): CatalogueProduct | undefined {
  return catalogue.products.find(
    (p) => p.kind === 'package' && p.packageId === planId,
  );
}

export function getProduct(
  catalogue: ProductCatalogueV2,
  productId: string,
): CatalogueProduct | undefined {
  return catalogue.products.find((p) => p.productId === productId);
}

export function packagePrice(
  product: CatalogueProduct,
  interval: BillingInterval,
): ProductPrice | undefined {
  return interval === 'annual' ? product.prices.annual : product.prices.oneTime;
}

export function snapshotFromPackage(
  product: CatalogueProduct,
  source: EntitlementSnapshot['source'],
  grantedAt: string,
  reason?: string,
  interval: BillingInterval = 'one_time',
): EntitlementSnapshot {
  const price = packagePrice(product, interval) ?? product.prices.oneTime;
  return {
    planId: product.packageId ?? 'free',
    catalogueVersion: CATALOGUE_VERSION,
    currency: 'USD',
    priceMinor: price?.priceMinor ?? 0,
    hostingYears: price?.hostingYears ?? 0,
    limits: product.limits
      ? { ...product.limits }
      : { ...FREE_LIMITS },
    features: [...product.features],
    source,
    grantedAt,
    reason,
    billingModel: price?.billingModel,
    productId: product.productId,
  };
}

export function addYearsIso(fromIso: string, years: number): string {
  const d = new Date(fromIso);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString();
}

export function addDaysIso(fromIso: string, days: number): string {
  const d = new Date(fromIso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  family: 1,
  kalvettu: 2,
  legacy: 3,
};

export function maxPlanId(a: PlanId, b: PlanId): PlanId {
  return PLAN_RANK[a] >= PLAN_RANK[b] ? a : b;
}

/** Quote validity window. */
export const UPGRADE_QUOTE_TTL_MS = 60 * 60 * 1000;

/**
 * Merge limits: take max for count caps; sum storage (package base replaced by
 * highest package, then add standalone storage deltas outside composer).
 */
export function mergeLimitsMax(base: PlanLimits, next: PlanLimits): PlanLimits {
  return {
    memorialSlots: Math.max(base.memorialSlots, next.memorialSlots),
    storageBytes: Math.max(base.storageBytes, next.storageBytes),
    galleryPhotos: Math.max(base.galleryPhotos, next.galleryPhotos),
    tributeImages: Math.max(base.tributeImages, next.tributeImages),
    familyTreeMembers: Math.max(base.familyTreeMembers, next.familyTreeMembers),
    extraAdmins: Math.max(base.extraAdmins, next.extraAdmins),
    mediaBatchLimit: Math.max(base.mediaBatchLimit, next.mediaBatchLimit),
  };
}

export function applyLimitDelta(
  limits: PlanLimits,
  delta?: Partial<PlanLimits>,
): PlanLimits {
  if (!delta) return limits;
  return {
    memorialSlots: limits.memorialSlots + (delta.memorialSlots ?? 0),
    storageBytes: limits.storageBytes + (delta.storageBytes ?? 0),
    galleryPhotos: limits.galleryPhotos + (delta.galleryPhotos ?? 0),
    tributeImages: Math.max(
      limits.tributeImages,
      delta.tributeImages ?? 0,
    ),
    familyTreeMembers:
      limits.familyTreeMembers + (delta.familyTreeMembers ?? 0),
    extraAdmins: Math.max(limits.extraAdmins, delta.extraAdmins ?? 0),
    mediaBatchLimit: Math.max(
      limits.mediaBatchLimit,
      delta.mediaBatchLimit ?? 0,
    ),
  };
}
