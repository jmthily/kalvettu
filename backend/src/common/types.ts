/** Shared domain types for Kalvettu backend */

export type ProfileType = 'living' | 'memorial' | 'ancestor';
export type PrivacyLevel = 'private' | 'family' | 'invited' | 'public';
export type PersonInviteStatus =
  | 'not_invited'
  | 'invited'
  | 'accepted'
  | 'declined'
  | 'needs_correction';
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';
export type InviteType = 'family' | 'friend' | 'share' | 'admin';
export type ContributorRole = 'owner' | 'admin' | 'contributor' | 'viewer' | 'friend';
export type MembershipKind = 'owner' | 'family' | 'friend';
export type StoryType =
  | 'tribute'
  | 'memory'
  | 'recipe'
  | 'lesson'
  | 'funny_story'
  | 'blessing'
  | 'migration_story'
  | 'care';
export type MediaType = 'photo' | 'video' | 'audio' | 'document';
export type MemorialPlan = 'free' | 'family' | 'kalvettu' | 'legacy';
export type MemorialPlanStatus =
  | 'active'
  | 'pending_payment'
  | 'past_due'
  | 'cancelled';
export type MemorialPaymentMethod =
  | 'free'
  | 'stripe'
  | 'bank_transfer'
  | 'card_manual';
export type MemorialBillingInterval = 'annual' | 'one_time';

export interface ProfileRecord {
  profileId: string;
  ownerUserSub: string;
  /**
   * Family-facing memorial owner admin (dashboard grants). Set when handing off
   * from personalised assistance or when transferring ownership.
   */
  primaryAdminEmail?: string;
  slug: string;
  profileType: ProfileType;
  fullName: string;
  tamilName?: string;
  sinhalaName?: string;
  knownAs?: string;
  village?: string;
  district?: string;
  countryOfBirth?: string;
  dateOfBirth?: string;
  dateOfPassing?: string;
  /**
   * IANA timezone for this memorial (e.g. Australia/Sydney).
   * Calendar dates (birth/passing) are stored as YYYY-MM-DD and must not shift;
   * this zone is used for timestamps / event wall-clock display.
   */
  timezone?: string;
  shortBio?: string;
  lifeHistory?: string;
  migrationStory?: string;
  education?: string;
  career?: string;
  marriageFamilyLife?: string;
  communityContribution?: string;
  favouriteSayings?: string;
  lifeLessons?: string;
  blessings?: string;
  profilePhotoUrl?: string;
  gender?: 'male' | 'female' | 'other';
  /** Birth order among siblings (1 = eldest). Used in family tree layout. */
  siblingOrder?: number;
  privacyLevel: PrivacyLevel;
  /**
   * Public gallery visibility. Missing means private: visitors must request
   * permission with email before media URLs are returned.
   */
  mediaVisibility?: 'private' | 'public';
  /**
   * Book view configuration.
   * Stored on the memorial profile so it can be edited by admins.
   */
  bookSectionOrder?: string[];
  bookPhotoMode?: 'all' | 'selected';
  bookSelectedPhotoIds?: string[];
  /** Print / online book tributes: all approved, or selected ordered IDs. */
  bookTributeMode?: 'all' | 'selected';
  bookTributeIds?: string[];
  /** Book cover: profile photo, a gallery media item, or none. */
  bookCoverMode?: 'profile' | 'media' | 'none';
  bookCoverMediaId?: string;
  bookCoverBottomMediaId?: string;
  bookSamarpanam?: string;
  bookPanchapuranam?: string;
  bookSivapuranam?: string;
  bookMudivurai?: string;
  bookNanriNavilal?: string;
  bookConfig?: Record<string, unknown>;
  /** Uploaded static Kalvettu book generation state. Publication is separate. */
  staticBook?: StaticBookRecord;
  /** Public memorial portrait size preset: sm | md | lg | xl. */
  portraitSize?: 'sm' | 'md' | 'lg' | 'xl';
  /** Circle (classic) or square framed cover. */
  portraitShape?: 'circle' | 'oval' | 'square' | 'rectangle';
  /** ornate (~1cm) | medium (~0.5cm) | plain (~0.25cm). */
  portraitFrameStyle?: 'ornate' | 'medium' | 'plain';
  /** Drape a flower garland over the portrait (legacy; prefer portraitGarlandStyle). */
  portraitGarland?: boolean;
  /** none | thin (rim U) | thick (fuller mala). Legacy "exact" maps to thin. */
  portraitGarlandStyle?: 'none' | 'thin' | 'thick' | 'exact';
  /** Care gestures around the photo, or on the offering tray below. */
  portraitGesturePlacement?: 'around' | 'tray';
  /** Photo-real garland + taller brass lamp images instead of SVG décor. */
  portraitRichDecor?: boolean;
  /** Header/cover backdrop behind the portrait. */
  portraitBackdrop?: 'maroon' | 'black';
  /** Paid / free plan for this memorial (entitlements). */
  plan?: MemorialPlan;
  planStatus?: MemorialPlanStatus;
  paymentMethod?: MemorialPaymentMethod;
  /** annual = once-a-year; one_time = fixed-term package. */
  billingInterval?: MemorialBillingInterval;
  planSelectedAt?: string;
  planActivatedAt?: string;
  /** Catalogue version of the entitlement snapshot (e.g. v1). */
  planCatalogueVersion?: string;
  /** Immutable package limits/features at purchase or grant time. */
  entitlementSnapshot?: Record<string, unknown>;
  hostingStatus?: HostingStatus;
  hostingActivatedAt?: string;
  hostingExpiresAt?: string;
  grandfathered?: boolean;
  billingAccountId?: string;
  storageBytesUsed?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PersonRecord {
  profileId: string;
  personId: string;
  fullName: string;
  email?: string;
  phone?: string;
  relationshipLabel: string;
  relationshipType?: string;
  relationshipGroup?: 'parent' | 'spouse' | 'sibling' | 'child' | 'other';
  treeTier?: string;
  parentSide?: 'deceased' | 'partner';
  parentRole?: 'father' | 'mother';
  parentPersonId?: string;
  spousePersonId?: string;
  gender?: 'male' | 'female' | 'other';
  dateOfBirth?: string;
  isLiving: boolean;
  notes?: string;
  photoUrl?: string;
  sortOrder?: number;
  linkedMemorialId?: string;
  linkedMemorialSlug?: string;
  inviteStatus: PersonInviteStatus;
  userSub?: string;
  canContribute: boolean;
  correctionMessage?: string;
  createdAt: string;
}

/** Sentinel profileId for site-level admin invites (KalvettuInvites PK is tokenHash). */
export const ADMIN_INVITE_PROFILE_ID = '__admin__';

/**
 * Scoped edit rights for a family-tree editor invite.
 * Example: cousin may edit aunt (`rootPersonId`) and aunt's children.
 */
export type FamilyEditInclude = 'person' | 'person_and_children';

export interface FamilyEditScope {
  /** Tree person whose details may be updated (e.g. dad's sister). */
  rootPersonId: string;
  include: FamilyEditInclude;
}

export interface InviteRecord {
  tokenHash: string;
  profileId: string;
  inviteType: InviteType;
  /** Set for family invites — links to an existing family tree person */
  personId?: string;
  email: string;
  /** Display name for friend invites */
  inviteeName?: string;
  status: InviteStatus;
  expiresAt: string;
  createdAt: string;
  acceptedAt?: string;
  /** Last time the invite email was sent (admin invites). */
  lastSentAt?: string;
  /** Per-memorial page grants for admin invites. */
  grants?: Record<string, MemorialPermission[]>;
  /**
   * When set, invitee is an editor for this person (and optional children),
   * not "joining as" that person. `personId` mirrors `editScope.rootPersonId`.
   */
  editScope?: FamilyEditScope;
}

export interface ContributorRecord {
  profileId: string;
  userSub: string;
  email: string;
  name?: string;
  role: ContributorRole;
  createdAt: string;
  /** Scoped people this contributor may edit (family editor invites). */
  editScope?: FamilyEditScope;
}

export interface StoryRecord {
  profileId: string;
  storyId: string;
  contributorUserSub?: string;
  personId?: string;
  storyType: StoryType;
  title?: string;
  content: string;
  mediaUrl?: string;
  contributorName?: string;
  contributorRelationship?: string;
  contributorLocation?: string;
  privacyLevel: PrivacyLevel;
  approved: boolean;
  sortOrder?: number;
  likesCount?: number;
  prayersCount?: number;
  createdAt: string;
}



export type MemorialEventType =
  | 'day_31'
  | 'death_anniversary'
  | 'birthday_remembrance'
  | 'custom';
export type RSVPStatus = 'attending' | 'maybe' | 'not_attending';

export interface RSVPRecord {
  email: string;
  name?: string;
  phone?: string;
  status: RSVPStatus;
  guestCount?: number;
  note?: string;
  isImportant?: boolean;
  respondedAt: string;
}

export interface MemorialEventRemindersSent {
  /** ISO timestamp when the 7-day-before reminder was sent */
  day7?: string;
  /** ISO timestamp when the 1-day-before reminder was sent */
  day1?: string;
}

export interface VenueSignInRecord {
  signInId: string;
  name: string;
  knownTo: string;
  email?: string;
  address?: string;
  phone?: string;
  signedInAt: string;
  distanceMeters?: number;
}

export type HomeVisitThanksTemplate = 'visit' | 'food' | 'both';

export interface HomeVisitRecord {
  memorialId: string;
  visitId: string;
  /** Who came — names, families, or groups (plain text). */
  visitorNames: string;
  visitDate: string;
  note?: string;
  /** Optional email to pre-fill vote-of-thanks. */
  visitorEmail?: string;
  /** Came to the home to be with the family. */
  visitedHome?: boolean;
  /** Shared a meal or brought food — time spent preparing. */
  sharedFood?: boolean;
  photoUrls?: string[];
  thanksSentAt?: string;
  thanksSentTo?: string;
  thanksTemplate?: HomeVisitThanksTemplate;
  createdByEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemorialEventRecord {
  memorialId: string;
  eventId: string;
  title: string;
  eventType: MemorialEventType;
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  reminderNote?: string;
  guestEmails?: string[];
  importantGuestEmails?: string[];
  rsvps?: RSVPRecord[];
  /** When true (default), hourly job may send 7-day and 1-day email reminders. */
  autoRemindersEnabled?: boolean;
  remindersSent?: MemorialEventRemindersSent;
  /** Stored as `s3:<fileKey>` — resolved to signed URLs in API responses. */
  photoUrls?: string[];
  /** Venue QR sign-in settings & collected attendees. */
  venueSignInEnabled?: boolean;
  venueSignInToken?: string;
  venueLat?: number;
  venueLng?: number;
  venueRadiusMeters?: number;
  venueKnownToOptions?: string[];
  venueSignIns?: VenueSignInRecord[];
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaRecord {
  profileId: string;
  mediaId: string;
  uploadedByUserSub: string;
  mediaType: MediaType;
  fileKey: string;
  fileUrl?: string;
  caption?: string;
  privacyLevel: PrivacyLevel;
  approved: boolean;
  /** SHA-256 of file bytes — used to skip duplicate gallery uploads. */
  contentHash?: string;
  createdAt: string;
}

export type MediaAccessStatus = 'pending' | 'approved' | 'denied';
export type MediaVisitorType = 'family' | 'friend';

/** Permission request stored in KalvettuMedia with mediaId `access#<email>`. */
export interface MediaAccessRecord {
  profileId: string;
  mediaId: string;
  recordKind: 'media_access';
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

/** JWT identity — admin, share link, or scoped family editor. */
export type AuthRole = 'admin' | 'share' | 'family_editor';

export interface AuthUserPayload {
  sub: string;
  email?: string;
  role: AuthRole;
  profileId?: string;
  tokenHash?: string;
}

export type HostingStatus =
  | 'ACTIVE'
  | 'READ_ONLY'
  | 'RECOVERY'
  | 'ARCHIVED';

export type BookProcessingStatus =
  | 'UPLOADING'
  | 'PROCESSING'
  | 'READY'
  | 'FAILED';
export type BookPublicationState = 'UNPUBLISHED' | 'PUBLISHED';

export interface StaticBookRecord {
  bookId: string;
  versionId: string;
  processingStatus: BookProcessingStatus;
  publicationState: BookPublicationState;
  fileName: string;
  fileSize: number;
  pageCount?: number;
  processedPages?: number;
  originalKey: string;
  storedBytes?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

/** One audit-history entry for a memorial (see KalvettuHistory table). */
export interface HistoryRecord {
  memorialId: string;
  /** Sortable: `${createdAt}_${uuid}` */
  historyId: string;
  actorEmail: string;
  actorSub?: string;
  action:
    | 'create'
    | 'update'
    | 'delete'
    | 'approve'
    | 'decline'
    | 'reorder'
    | 'import'
    | 'billing.complimentary_grant'
    | 'billing.grandfather'
    | 'billing.stripe_package'
    | 'billing.stripe_standalone';
  entity: 'memorial' | 'person' | 'tribute' | 'care' | 'media' | 'billing';
  entityId?: string;
  summary: string;
  detail?: Record<string, unknown>;
  createdAt: string;
}

/** Pages of a memorial an invited admin may be granted, per memorial. */
export type MemorialPermission = 'memorial' | 'family' | 'tributes' | 'media';

export const ALL_MEMORIAL_PERMISSIONS: MemorialPermission[] = [
  'memorial',
  'family',
  'tributes',
  'media',
];

export interface AdminRecord {
  email: string;
  passwordHash: string;
  createdAt: string;
  /** Site owner: full access to all memorials and can invite/grant admins. */
  isOwner?: boolean;
  /** Memorial (profile) IDs this admin has any access to. Owner ignores this. */
  memorialIds?: string[];
  /** Per-memorial page permissions. Legacy records without this = full access to memorialIds. */
  grants?: Record<string, MemorialPermission[]>;
  invitedBy?: string;
}
