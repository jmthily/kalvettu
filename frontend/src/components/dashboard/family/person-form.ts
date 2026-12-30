import type { RelationshipGroup } from "@/lib/family-groups";

export type PersonFormData = {
  fullName: string;
  relationshipLabel: string;
  relationshipGroup: RelationshipGroup;
  parentSide: "" | "deceased" | "partner";
  parentRole: "" | "father" | "mother";
  parentPersonId: string;
  spousePersonId: string;
  gender: "" | "male" | "female" | "other";
  sortOrder: string;
  email: string;
  dateOfBirth: string;
  isLiving: boolean;
  linkedMemorialId: string;
  linkedMemorialSlug: string;
};

export const emptyForm: PersonFormData = {
  fullName: "",
  relationshipLabel: "",
  relationshipGroup: "child",
  parentSide: "",
  parentRole: "",
  parentPersonId: "",
  spousePersonId: "",
  gender: "",
  sortOrder: "",
  email: "",
  dateOfBirth: "",
  isLiving: true,
  linkedMemorialId: "",
  linkedMemorialSlug: "",
};
