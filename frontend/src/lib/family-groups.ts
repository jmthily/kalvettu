export type RelationshipGroup = "parent" | "spouse" | "sibling" | "child" | "other";

export const RELATIONSHIP_GROUPS: {
  value: RelationshipGroup;
  label: string;
  orderHint: string;
}[] = [
  {
    value: "parent",
    label: "Parents (grandparents row)",
    orderHint: "Set side (memorial vs partner) and role (father/mother)",
  },
  {
    value: "spouse",
    label: "Spouse / partner (memorial row)",
    orderHint: "Main partner beside the memorial person — label as Husband or Wife",
  },
  {
    value: "sibling",
    label: "Siblings",
    orderHint: "Sibling order (1 = eldest)",
  },
  {
    value: "child",
    label: "Children & descendants",
    orderHint: "Link to a parent for nested families (grandchildren, etc.)",
  },
  {
    value: "other",
    label: "Other relatives",
    orderHint: "Display order (1 = first)",
  },
];

export function groupLabel(group: RelationshipGroup): string {
  return RELATIONSHIP_GROUPS.find((g) => g.value === group)?.label ?? "Other";
}

export function orderHintFor(group: RelationshipGroup): string {
  return RELATIONSHIP_GROUPS.find((g) => g.value === group)?.orderHint ?? "";
}

export function isSpouseMember(
  relationship: string,
  group?: RelationshipGroup | null
): boolean {
  if (group === "spouse") return true;
  return /\b(wife|husband|spouse|partner)\b/i.test(relationship);
}

export function sortByOrder<T extends { sortOrder?: number | null; fullName: string }>(
  members: T[]
): T[] {
  return [...members].sort((a, b) => {
    const ao = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.fullName.localeCompare(b.fullName);
  });
}
