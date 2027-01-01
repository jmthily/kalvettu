import type {
  MediaRecord,
  PersonRecord,
  ProfileRecord,
  StoryRecord,
  MemorialEventRecord,
  RSVPRecord,
} from './types';

/** API-facing memorial shape (maps from KalvettuProfiles). */
export interface MemorialDto {
  memorialId: string;
  slug: string;
  fullName: string;
  tamilName?: string;
  knownAs?: string;
  village?: string;
  dateOfBirth?: string;
  dateOfPassing?: string;
  timezone?: string;
  biography?: string;
  lifeHistory?: string;
  profilePhotoUrl?: string;
  gender?: 'male' | 'female' | 'other';
  siblingOrder?: number;
  privacyLevel: string;
  /** private = request email permission; public = anyone can view gallery. */
  mediaVisibility?: 'private' | 'public';
  /** Book view configuration (admin controlled). */
  bookSectionOrder?: string[];
  bookPhotoMode?: 'all' | 'selected';
  bookSelectedPhotoIds?: string[];
  bookTributeMode?: 'all' | 'selected';
  bookTributeIds?: string[];
  bookCoverMode?: 'profile' | 'media' | 'none';
  bookCoverMediaId?: string;
  bookCoverBottomMediaId?: string;
  bookSamarpanam?: string;
  bookPanchapuranam?: string;
  bookSivapuranam?: string;
  bookMudivurai?: string;
  bookNanriNavilal?: string;
  bookConfig?: Record<string, unknown>;
  portraitSize?: 'sm' | 'md' | 'lg' | 'xl';
  portraitShape?: 'circle' | 'oval' | 'square' | 'rectangle';
  portraitFrameStyle?: 'ornate' | 'medium' | 'plain';
  portraitGarland?: boolean;
  portraitGarlandStyle?: 'none' | 'thin' | 'thick' | 'exact';
  portraitGesturePlacement?: 'around' | 'tray';
  portraitRichDecor?: boolean;
  portraitBackdrop?: 'maroon' | 'black';
  plan?: 'free' | 'family' | 'kalvettu' | 'legacy';
  planStatus?: 'active' | 'pending_payment' | 'past_due' | 'cancelled';
  paymentMethod?: 'free' | 'stripe' | 'bank_transfer' | 'card_manual';
  billingInterval?: 'annual' | 'one_time';
  planSelectedAt?: string;
  planActivatedAt?: string;
  planCatalogueVersion?: string;
  entitlementSnapshot?: Record<string, unknown>;
  hostingStatus?: 'ACTIVE' | 'READ_ONLY' | 'RECOVERY' | 'ARCHIVED';
  hostingActivatedAt?: string;
  hostingExpiresAt?: string;
  grandfathered?: boolean;
  billingAccountId?: string;
  storageBytesUsed?: number;
  createdAt: string;
  updatedAt: string;
  /** Normalised admin email that owns this memorial for the family. */
  primaryAdminEmail?: string;
}

export interface FamilyMemberDto {
  personId: string;
  memorialId: string;
  fullName: string;
  relationship: string;
  relationshipGroup?: 'parent' | 'spouse' | 'sibling' | 'child' | 'other';
  treeTier?: string | null;
  parentSide?: 'deceased' | 'partner';
  parentRole?: 'father' | 'mother';
  parentPersonId?: string;
  spousePersonId?: string;
  gender?: 'male' | 'female' | 'other';
  sortOrder?: number;
  email?: string;
  dateOfBirth?: string;
  isLiving: boolean;
  photoUrl?: string;
  linkedMemorialId?: string;
  linkedMemorialSlug?: string;
}

export interface TributeDto {
  tributeId: string;
  memorialId: string;
  name?: string;
  relationship?: string;
  location?: string;
  message: string;
  approved: boolean;
  sortOrder?: number;
  likesCount: number;
  prayersCount: number;
  createdAt: string;
}



export interface RSVPDto {
  email: string;
  name?: string;
  phone?: string;
  status: 'attending' | 'maybe' | 'not_attending';
  guestCount?: number;
  note?: string;
  isImportant?: boolean;
  respondedAt: string;
}

export interface MemorialEventPhotoDto {
  fileKey: string;
  url: string;
}

export interface VenueSignInDto {
  signInId: string;
  name: string;
  knownTo: string;
  email?: string;
  address?: string;
  phone?: string;
  signedInAt: string;
  distanceMeters?: number;
}

export interface MemorialEventDto {
  eventId: string;
  memorialId: string;
  title: string;
  eventType: 'day_31' | 'death_anniversary' | 'birthday_remembrance' | 'custom';
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  reminderNote?: string;
  guestEmails: string[];
  importantGuestEmails: string[];
  rsvps: RSVPDto[];
  autoRemindersEnabled: boolean;
  remindersSent: { day7?: string; day1?: string };
  photos: MemorialEventPhotoDto[];
  venueSignInEnabled: boolean;
  venueSignInToken?: string;
  venueLat?: number;
  venueLng?: number;
  venueRadiusMeters: number;
  venueKnownToOptions: string[];
  hasVenueLocation: boolean;
  venueSignIns?: VenueSignInDto[];
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareGestureDto {
  careId: string;
  memorialId: string;
  gesture:
    | 'candle'
    | 'flowers'
    | 'prayer'
    | 'incense'
    | 'lamp'
    | 'leaves'
    | 'garland';
  name?: string;
  note?: string;
  approved: boolean;
  createdAt: string;
}

export interface MediaDto {
  mediaId: string;
  memorialId: string;
  type: 'photo' | 'video' | 'audio' | 'document';
  fileKey: string;
  caption?: string;
  approved: boolean;
  fileUrl?: string;
  createdAt: string;
}

export function toMemorial(p: ProfileRecord): MemorialDto {
  return {
    memorialId: p.profileId,
    slug: p.slug,
    fullName: p.fullName,
    tamilName: p.tamilName,
    knownAs: p.knownAs,
    village: p.village,
    dateOfBirth: p.dateOfBirth,
    dateOfPassing: p.dateOfPassing,
    timezone: p.timezone,
    biography: p.shortBio,
    lifeHistory: p.lifeHistory,
    profilePhotoUrl: p.profilePhotoUrl,
    gender: p.gender,
    siblingOrder: p.siblingOrder,
    privacyLevel: p.privacyLevel,
    mediaVisibility: p.mediaVisibility === 'public' ? 'public' : 'private',
    bookSectionOrder: p.bookSectionOrder,
    bookPhotoMode: p.bookPhotoMode,
    bookSelectedPhotoIds: p.bookSelectedPhotoIds,
    bookTributeMode: p.bookTributeMode,
    bookTributeIds: p.bookTributeIds,
    bookCoverMode: p.bookCoverMode,
    bookCoverMediaId: p.bookCoverMediaId,
    bookCoverBottomMediaId: p.bookCoverBottomMediaId,
    bookSamarpanam: p.bookSamarpanam,
    bookPanchapuranam: p.bookPanchapuranam,
    bookSivapuranam: p.bookSivapuranam,
    bookMudivurai: p.bookMudivurai,
    bookNanriNavilal: p.bookNanriNavilal,
    bookConfig: p.bookConfig,
    portraitSize: p.portraitSize,
    portraitShape: p.portraitShape,
    portraitFrameStyle: p.portraitFrameStyle,
    portraitGarland: p.portraitGarland,
    portraitGarlandStyle: p.portraitGarlandStyle,
    portraitGesturePlacement: p.portraitGesturePlacement,
    portraitRichDecor: p.portraitRichDecor,
    portraitBackdrop: p.portraitBackdrop,
    plan: p.plan,
    planStatus: p.planStatus,
    paymentMethod: p.paymentMethod,
    billingInterval: p.billingInterval,
    planSelectedAt: p.planSelectedAt,
    planActivatedAt: p.planActivatedAt,
    planCatalogueVersion: p.planCatalogueVersion,
    entitlementSnapshot: p.entitlementSnapshot,
    hostingStatus: p.hostingStatus,
    hostingActivatedAt: p.hostingActivatedAt,
    hostingExpiresAt: p.hostingExpiresAt,
    grandfathered: p.grandfathered,
    billingAccountId: p.billingAccountId,
    storageBytesUsed: p.storageBytesUsed,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    primaryAdminEmail: p.primaryAdminEmail,
  };
}

export function toFamilyMember(p: PersonRecord): FamilyMemberDto {
  return {
    personId: p.personId,
    memorialId: p.profileId,
    fullName: p.fullName,
    relationship: p.relationshipLabel,
    relationshipGroup: p.relationshipGroup ?? 'other',
    treeTier: p.treeTier ?? null,
    parentSide: p.parentSide,
    parentRole: p.parentRole,
    parentPersonId: p.parentPersonId,
    spousePersonId: p.spousePersonId,
    gender: p.gender,
    sortOrder: p.sortOrder,
    email: p.email,
    dateOfBirth: p.dateOfBirth,
    isLiving: p.isLiving,
    photoUrl: p.photoUrl,
    linkedMemorialId: p.linkedMemorialId,
    linkedMemorialSlug: p.linkedMemorialSlug,
  };
}

export function toTribute(s: StoryRecord): TributeDto {
  return {
    tributeId: s.storyId,
    memorialId: s.profileId,
    name: s.contributorName,
    relationship: s.contributorRelationship,
    location: s.contributorLocation,
    message: s.content,
    approved: s.approved,
    sortOrder: s.sortOrder,
    likesCount: s.likesCount ?? 0,
    prayersCount: s.prayersCount ?? 0,
    createdAt: s.createdAt,
  };
}



function toRsvp(r: RSVPRecord): RSVPDto {
  return {
    email: r.email,
    name: r.name,
    phone: r.phone,
    status: r.status,
    guestCount: r.guestCount,
    note: r.note,
    isImportant: r.isImportant,
    respondedAt: r.respondedAt,
  };
}

export function toMemorialEvent(
  e: MemorialEventRecord,
  photos: MemorialEventPhotoDto[] = [],
  includePrivate = true,
): MemorialEventDto {
  const hasVenueLocation =
    typeof e.venueLat === 'number' && typeof e.venueLng === 'number';
  return {
    eventId: e.eventId,
    memorialId: e.memorialId,
    title: e.title,
    eventType: e.eventType,
    description: e.description,
    date: e.date,
    startTime: e.startTime,
    endTime: e.endTime,
    location: e.location,
    reminderNote: e.reminderNote,
    guestEmails: includePrivate ? (e.guestEmails ?? []) : [],
    importantGuestEmails: includePrivate ? (e.importantGuestEmails ?? []) : [],
    rsvps: includePrivate ? (e.rsvps ?? []).map(toRsvp) : [],
    autoRemindersEnabled: e.autoRemindersEnabled !== false,
    remindersSent: e.remindersSent ?? {},
    photos,
    venueSignInEnabled: Boolean(e.venueSignInEnabled),
    ...(includePrivate ? { venueSignInToken: e.venueSignInToken } : {}),
    ...(includePrivate ? { venueLat: e.venueLat, venueLng: e.venueLng } : {}),
    venueRadiusMeters: e.venueRadiusMeters ?? 300,
    venueKnownToOptions: e.venueKnownToOptions ?? [],
    hasVenueLocation,
    ...(includePrivate ? { venueSignIns: e.venueSignIns ?? [] } : {}),
    createdByEmail: e.createdByEmail,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

export function toCareGesture(s: StoryRecord): CareGestureDto {
  let parsed: { gesture?: CareGestureDto['gesture']; note?: string } = {};
  try {
    parsed = JSON.parse(s.content || '{}') as typeof parsed;
  } catch {
    parsed = { note: s.content };
  }
  return {
    careId: s.storyId,
    memorialId: s.profileId,
    gesture: parsed.gesture ?? 'flowers',
    name: s.contributorName,
    note: parsed.note,
    approved: s.approved,
    createdAt: s.createdAt,
  };
}

export function toMediaDto(m: MediaRecord): MediaDto {
  return {
    mediaId: m.mediaId,
    memorialId: m.profileId,
    type: m.mediaType,
    fileKey: m.fileKey,
    caption: m.caption,
    approved: m.approved,
    fileUrl: m.fileUrl,
    createdAt: m.createdAt,
  };
}
