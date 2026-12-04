export interface Memorial {
  memorialId: string;
  slug: string;
  fullName: string;
  tamilName?: string | null;
  knownAs?: string | null;
  village?: string | null;
  dateOfBirth?: string | null;
  dateOfPassing?: string | null;
  biography?: string | null;
  lifeHistory?: string | null;
  profilePhotoUrl?: string | null;
  gender?: "male" | "female" | "other" | null;
  /** Birth order among siblings (1 = eldest). */
  siblingOrder?: number | null;
  privacyLevel: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMember {
  personId: string;
  memorialId: string;
  fullName: string;
  relationship: string;
  relationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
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
}

export interface AdminAccount {
  email: string;
  isOwner: boolean;
  memorialIds: string[];
  createdAt: string;
}

export interface HistoryEntry {
  memorialId: string;
  historyId: string;
  actorEmail: string;
  action: "create" | "update" | "delete" | "approve" | "reorder";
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
}

export interface Person {
  personId: string;
  fullName: string;
  relationshipLabel: string;
  photoUrl?: string | null;
  isLiving: boolean;
}
