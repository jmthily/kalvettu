import { sortByOrder } from "@/lib/family-groups";
import type { FamilyMember, Memorial } from "@/lib/types";

/** Birth order among siblings (1 = eldest). */
export function resolveMemorialSiblingOrder(memorial: Memorial): number {
  if (memorial.siblingOrder != null && memorial.siblingOrder > 0) {
    return memorial.siblingOrder;
  }
  return 1;
}

/** Birth order of the memorial person's main partner among their own siblings. */
export function resolvePartnerSiblingOrder(
  partner?: Pick<FamilyMember, "sortOrder"> | null
): number {
  if (partner?.sortOrder != null && partner.sortOrder > 0) {
    return partner.sortOrder;
  }
  return 1;
}

export function siblingBirthOrder(member: FamilyMember): number {
  return member.sortOrder ?? Number.MAX_SAFE_INTEGER;
}

/** Default order when adding a younger sibling. */
export function suggestNewSiblingOrder(
  memorial: Memorial,
  members: FamilyMember[]
): number {
  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const orders = members
    .filter((m) => m.relationshipGroup === "sibling")
    .map((m) => m.sortOrder)
    .filter((n): n is number => n != null && n > 0);

  const maxOrder =
    orders.length > 0 ? Math.max(...orders, memorialOrder) : memorialOrder;
  return maxOrder + 1;
}

export function splitSiblingsAroundMemorial(
  memorial: Memorial,
  members: FamilyMember[]
): {
  left: FamilyMember[];
  right: FamilyMember[];
  memorialOrder: number;
} {
  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const siblings = sortByOrder(
    members.filter((m) => (m.relationshipGroup ?? "other") === "sibling")
  );

  const left: FamilyMember[] = [];
  const right: FamilyMember[] = [];

  for (const sibling of siblings) {
    const order = siblingBirthOrder(sibling);
    if (order < memorialOrder) {
      left.push(sibling);
    } else {
      right.push(sibling);
    }
  }

  return { left, right, memorialOrder };
}
