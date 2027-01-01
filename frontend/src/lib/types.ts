import type { KalvettuBookConfig } from "@/lib/kalvettu-book-config";

export interface Memorial {
  memorialId: string;
  slug: string;
  fullName: string;
  tamilName?: string | null;
  knownAs?: string | null;
  village?: string | null;
  dateOfBirth?: string | null;
  dateOfPassing?: string | null;
  /** IANA timezone (e.g. Australia/Sydney) — calendar dates stay stable worldwide. */
  timezone?: string | null;
  biography?: string | null;
  lifeHistory?: string | null;
  profilePhotoUrl?: string | null;
  gender?: "male" | "female" | "other" | null;
  /** Birth order among siblings (1 = eldest). */
  siblingOrder?: number | null;
  privacyLevel: string;
  /** private (default) = visitors request email permission to view gallery media. */
  mediaVisibility?: "private" | "public" | null;
  createdAt: string;
  updatedAt: string;
  /** Family memorial owner admin (dashboard). */
  primaryAdminEmail?: string | null;
  /** Admin-controlled book view settings. */
  bookSectionOrder?: string[] | null;
  bookPhotoMode?: "all" | "selected" | null;
  bookSelectedPhotoIds?: string[] | null;
  /** Print / online book tributes: all approved, or selected ordered IDs. */
  bookTributeMode?: "all" | "selected" | null;
  bookTributeIds?: string[] | null;
  /** Book cover image source. */
  bookCoverMode?: "profile" | "media" | "none" | null;
  /** Gallery mediaId when bookCoverMode is "media" (top half of Page 1). */
  bookCoverMediaId?: string | null;
  /** Optional second cover image for the bottom half of Page 1. */
  bookCoverBottomMediaId?: string | null;
  /** Kalvettu book chapters. */
  bookSamarpanam?: string | null;
  bookPanchapuranam?: string | null;
  bookSivapuranam?: string | null;
  bookMudivurai?: string | null;
  /** Last page / back cover: நன்றி நவிலல் / Acknowledgements. */
  bookNanriNavilal?: string | null;
  /** Structured Kalvettu book design & chapters config (front/back cover designer, thithi venba, thothirappadalkal, oorchirappu). */
  bookConfig?: KalvettuBookConfig | null;
  /** Public memorial portrait diameter: sm | md | lg | xl (half A3). */
  portraitSize?: "sm" | "md" | "lg" | "xl" | null;
  /** Circle (classic) or square framed cover. */
  portraitShape?: "circle" | "square" | null;
  /** ornate (~1cm) | medium (~0.5cm) | plain (~0.25cm). */
  portraitFrameStyle?: "ornate" | "medium" | "plain" | null;
  /** Drape a flower garland over the portrait (legacy; prefer portraitGarlandStyle). */
  portraitGarland?: boolean | null;
  /** none | thin (rim U) | thick (fuller mala). Legacy "exact" maps to thin. */
  portraitGarlandStyle?: "none" | "thin" | "thick" | "exact" | null;
  /** Care gestures around the photo, or on the offering tray below. */
  portraitGesturePlacement?: "around" | "tray" | null;
  /** Photo-real garland + taller brass lamp images instead of SVG décor. */
  portraitRichDecor?: boolean | null;
  /** Header/cover backdrop behind the portrait. */
  portraitBackdrop?: "maroon" | "black" | null;
  /** Billing plan for entitlements. Missing = grandfathered Kalvettu access. */
  plan?: "free" | "family" | "kalvettu" | "legacy" | null;
  planStatus?: "active" | "pending_payment" | "past_due" | "cancelled" | null;
  paymentMethod?: "free" | "stripe" | "bank_transfer" | "card_manual" | null;
  /** annual = once-a-year subscription; one_time = fixed-term package. */
  billingInterval?: "annual" | "one_time" | null;
  planSelectedAt?: string | null;
  planActivatedAt?: string | null;
  planCatalogueVersion?: string | null;
  hostingStatus?: "ACTIVE" | "READ_ONLY" | "RECOVERY" | "ARCHIVED" | null;
  hostingActivatedAt?: string | null;
  hostingExpiresAt?: string | null;
  grandfathered?: boolean | null;
  storageBytesUsed?: number | null;
  /** Effective catalogue features, including standalone purchases. */
  features?: string[] | null;
  tributeImageLimit?: number | null;
}

export type BookProcessingStatus =
  | "UPLOADING"
  | "PROCESSING"
  | "READY"
  | "FAILED";
export type BookPublicationState = "UNPUBLISHED" | "PUBLISHED";

export interface StaticBookPage {
  pageNumber: number;
  url: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
}

export interface StaticBookStatus {
  bookId: string | null;
  versionId: string | null;
  processingStatus: BookProcessingStatus | null;
  publicationState: BookPublicationState | null;
  fileName: string | null;
  fileSize: number | null;
  pageCount: number | null;
  processedPages: number | null;
  error: string | null;
  originalPdfUrl: string | null;
  pages: StaticBookPage[];
  limits: {
    maxPdfBytes: number;
    maxPages: number;
    maxConcurrentJobs: number;
  };
}

export interface FamilyMember {
  personId: string;
  memorialId: string;
  fullName: string;
  relationship: string;
  relationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
  /** Standard tree row (see family-tree-tiers.ts). */
  treeTier?: string | null;
  parentSide?: "deceased" | "partner" | null;
  parentRole?: "father" | "mother" | null;
  parentPersonId?: string | null;
  spousePersonId?: string | null;
  gender?: "male" | "female" | "other" | null;
  sortOrder?: number | null;
  email?: string | null;
  dateOfBirth?: string | null;
  isLiving: boolean;
  photoUrl?: string | null;
  linkedMemorialId?: string | null;
  linkedMemorialSlug?: string | null;
}

export type MemorialNameMatch = {
  memorialId: string;
  slug: string;
  fullName: string;
  tamilName?: string | null;
  knownAs?: string | null;
  dateOfPassing?: string | null;
  match: "exact" | "partial";
};

export type FamilyImportSource = {
  memorialId: string;
  slug: string;
  fullName: string;
  tamilName?: string | null;
  knownAs?: string | null;
};

export type FamilyImportPreviewPerson = FamilyTreeExportPerson & {
  sourceRelationshipLabel?: string;
  sourceRelationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
};

export type FamilyImportPersonMapping = {
  tempId: string;
  include: boolean;
  relationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
  relationshipLabel?: string;
};

export type FamilyImportPreview = {
  source: {
    memorialId: string;
    slug: string;
    fullName: string;
    tamilName?: string | null;
  };
  target: {
    memorialId: string;
    fullName: string;
    tamilName?: string | null;
  };
  suggestedAnchorTempId: string | null;
  anchorTempId: string | null;
  branchTempId: string | null;
  remapped: boolean;
  anchorChoices: Array<{
    tempId: string;
    fullName: string;
    relationshipLabel: string;
  }>;
  people: FamilyImportPreviewPerson[];
}

/** Pages of a memorial an admin can be granted, per memorial. */
export type MemorialPermission = "memorial" | "family" | "tributes" | "media";

export type MemorialGrants = Record<string, MemorialPermission[]>;

export type AdminInviteStatus = "pending" | "accepted" | "expired" | "revoked";

export interface AdminInvite {
  inviteId: string;
  email: string;
  grants: MemorialGrants;
  status: AdminInviteStatus;
  createdAt: string;
  lastSentAt: string;
  expiresAt: string;
  acceptedAt?: string;
}

export interface AdminAccount {
  email: string;
  isOwner: boolean;
  memorialIds: string[];
  /** Per-memorial page permissions. Owner implicitly has all. */
  grants: MemorialGrants;
  createdAt: string;
}

export interface HistoryEntry {
  memorialId: string;
  historyId: string;
  actorEmail: string;
  action: "create" | "update" | "delete" | "approve" | "decline" | "reorder";
  entity: "memorial" | "person" | "tribute" | "media";
  entityId?: string;
  summary: string;
  createdAt: string;
}

export interface Tribute {
  tributeId: string;
  memorialId: string;
  name?: string | null;
  relationship?: string | null;
  location?: string | null;
  message: string;
  approved: boolean;
  sortOrder?: number | null;
  likesCount?: number;
  prayersCount?: number;
  createdAt: string;
}


export type CareGestureKind =
  | "candle"
  | "flowers"
  | "prayer"
  | "incense"
  | "lamp"
  | "leaves"
  | "garland";


export type EventType = "day_31" | "death_anniversary" | "birthday_remembrance" | "custom";
export type RSVPStatus = "attending" | "maybe" | "not_attending";

export interface EventRsvp {
  email: string;
  name?: string;
  phone?: string;
  status: RSVPStatus;
  guestCount?: number;
  note?: string;
  isImportant?: boolean;
  respondedAt: string;
}

export interface MemorialEventPhoto {
  fileKey: string;
  url: string;
}

export type HomeVisitThanksTemplate = "visit" | "food" | "both";

export interface HomeVisit {
  visitId: string;
  memorialId: string;
  visitorNames: string;
  visitDate: string;
  note?: string;
  visitorEmail?: string;
  visitedHome?: boolean;
  sharedFood?: boolean;
  photos: MemorialEventPhoto[];
  thanksSentAt?: string;
  thanksSentTo?: string;
  thanksTemplate?: HomeVisitThanksTemplate;
  createdAt: string;
  updatedAt: string;
}

export interface VenueSignIn {
  signInId: string;
  name: string;
  knownTo: string;
  email?: string;
  address?: string;
  phone?: string;
  signedInAt: string;
  distanceMeters?: number;
}

export interface MemorialEvent {
  eventId: string;
  memorialId: string;
  title: string;
  eventType: EventType;
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  reminderNote?: string;
  guestEmails: string[];
  importantGuestEmails: string[];
  rsvps: EventRsvp[];
  autoRemindersEnabled: boolean;
  remindersSent: { day7?: string; day1?: string };
  photos: MemorialEventPhoto[];
  venueSignInEnabled?: boolean;
  venueSignInToken?: string;
  venueLat?: number;
  venueLng?: number;
  venueRadiusMeters?: number;
  venueKnownToOptions?: string[];
  hasVenueLocation?: boolean;
  venueSignIns?: VenueSignIn[];
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareGesture {
  careId: string;
  memorialId: string;
  gesture: CareGestureKind;
  name?: string | null;
  note?: string | null;
  approved: boolean;
  createdAt: string;
}

export interface MediaItem {
  mediaId: string;
  profileId?: string;
  memorialId?: string;
  mediaType: "photo" | "video" | "audio" | "document";
  fileKey: string;
  fileUrl?: string;
  caption?: string | null;
  approved: boolean;
  contentHash?: string;
  duplicate?: boolean;
}

export type MediaAccessStatus = "pending" | "approved" | "denied";
export type MediaVisitorType = "family" | "friend";

export interface MediaAccessRequest {
  profileId: string;
  mediaId: string;
  email: string;
  name?: string;
  visitorType: MediaVisitorType;
  linkedPersonId?: string;
  linkedPersonName?: string;
  status: MediaAccessStatus;
  viewCount: number;
  lastViewedAt?: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  deniedAt?: string;
  deniedBy?: string;
}

export interface MediaAccessResult {
  status: MediaAccessStatus | "public";
  message: string;
  accessToken?: string;
  items?: MediaItem[];
  viewCount?: number;
}

export interface Person {
  personId: string;
  fullName: string;
  relationshipLabel: string;
  photoUrl?: string | null;
  isLiving: boolean;
}

/** Portable family tree JSON for export/import between memorials. */
export interface FamilyTreeExportPerson {
  tempId: string;
  fullName: string;
  relationshipLabel: string;
  relationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
  parentSide?: "deceased" | "partner";
  parentRole?: "father" | "mother";
  parentTempId?: string | null;
  spouseTempId?: string | null;
  gender?: "male" | "female" | "other";
  sortOrder?: number;
  dateOfBirth?: string | null;
  isLiving?: boolean;
  notes?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedMemorialId?: string | null;
  linkedMemorialSlug?: string | null;
}

export interface FamilyTreeExport {
  version: number;
  exportedAt: string;
  sourceMemorial: {
    memorialId: string;
    fullName: string;
    gender?: "male" | "female" | "other";
    siblingOrder?: number;
  };
  people: FamilyTreeExportPerson[];
}
