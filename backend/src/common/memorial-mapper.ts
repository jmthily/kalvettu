import type {
  MediaRecord,
  PersonRecord,
  ProfileRecord,
  StoryRecord,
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
  biography?: string;
  lifeHistory?: string;
  profilePhotoUrl?: string;
  gender?: 'male' | 'female' | 'other';
  siblingOrder?: number;
  privacyLevel: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMemberDto {
  personId: string;
  memorialId: string;
  fullName: string;
  relationship: string;
  relationshipGroup?: 'parent' | 'spouse' | 'sibling' | 'child' | 'other';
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
    biography: p.shortBio,
    lifeHistory: p.lifeHistory,
    profilePhotoUrl: p.profilePhotoUrl,
    gender: p.gender,
    siblingOrder: p.siblingOrder,
    privacyLevel: p.privacyLevel,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function toFamilyMember(p: PersonRecord): FamilyMemberDto {
  return {
    personId: p.personId,
    memorialId: p.profileId,
    fullName: p.fullName,
    relationship: p.relationshipLabel,
    relationshipGroup: p.relationshipGroup ?? 'other',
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
