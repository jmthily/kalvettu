/** Shared domain types for Kalvettu backend */

export type ProfileType = 'living' | 'memorial' | 'ancestor';
export type PrivacyLevel = 'private' | 'family' | 'invited' | 'public';
export type PersonInviteStatus =
  | 'not_invited'
  | 'invited'
  | 'accepted'
  | 'declined'
  | 'needs_correction';
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'expired';
export type InviteType = 'family' | 'friend' | 'share';
export type ContributorRole = 'owner' | 'admin' | 'contributor' | 'viewer' | 'friend';
export type MembershipKind = 'owner' | 'family' | 'friend';
export type StoryType =
  | 'tribute'
  | 'memory'
  | 'recipe'
  | 'lesson'
  | 'funny_story'
  | 'blessing'
  | 'migration_story';
export type MediaType = 'photo' | 'video' | 'audio' | 'document';

export interface ProfileRecord {
  profileId: string;
  ownerUserSub: string;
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
  inviteStatus: PersonInviteStatus;
  userSub?: string;
  canContribute: boolean;
  correctionMessage?: string;
  createdAt: string;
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
}

export interface ContributorRecord {
  profileId: string;
  userSub: string;
  email: string;
  name?: string;
  role: ContributorRole;
  createdAt: string;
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
  createdAt: string;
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
  createdAt: string;
}

/** JWT identity — admin (dashboard) or share (family contributor link). */
export type AuthRole = 'admin' | 'share';

export interface AuthUserPayload {
  sub: string;
  email?: string;
  role: AuthRole;
  profileId?: string;
  tokenHash?: string;
}

/** One audit-history entry for a memorial (see KalvettuHistory table). */
export interface HistoryRecord {
  memorialId: string;
  /** Sortable: `${createdAt}_${uuid}` */
  historyId: string;
  actorEmail: string;
  action: 'create' | 'update' | 'delete' | 'approve' | 'reorder';
  entity: 'memorial' | 'person' | 'tribute' | 'media';
  entityId?: string;
  summary: string;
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
