import type { FamilyMember, Memorial } from "@/lib/types";
import { sortByOrder } from "@/lib/family-groups";
import {
  resolveMemorialSiblingOrder,
  siblingBirthOrder,
} from "@/lib/family-sibling-order";

export type TreePerson = {
  id: string;
  fullName: string;
  relationshipLabel: string;
  photoUrl?: string | null;
  isLiving: boolean;
  isMemorial?: boolean;
  gender?: "male" | "female" | "other" | null;
};

export type ParentPair = {
  father: TreePerson | null;
  mother: TreePerson | null;
};

export type SubtreeNode = {
  person: TreePerson;
  spouse: TreePerson | null;
  children: SubtreeNode[];
};

const FATHER_RE = /\b(father|appa|appan|dad|daddy|thatha)\b/i;
const MOTHER_RE = /\b(mother|amma|ammah|mom|mummy)\b/i;
const HUSBAND_RE = /\b(husband|kanavan|mappillai)\b/i;
const WIFE_RE = /\b(wife|manaivi|pengal)\b/i;

export function inferParentRole(
  member: FamilyMember
): "father" | "mother" | null {
  if (member.parentRole) return member.parentRole;
  if (FATHER_RE.test(member.relationship)) return "father";
  if (MOTHER_RE.test(member.relationship)) return "mother";
  return null;
}

export function inferParentSide(
  member: FamilyMember
): "deceased" | "partner" | null {
  if (member.parentSide) return member.parentSide;
  if (/\b(partner|spouse|in[- ]?law|wife|husband)\b/i.test(member.relationship)) {
    return "partner";
  }
  return "deceased";
}

function displayName(name?: string | null, fallback = "Unknown"): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : fallback;
}

function toTreePerson(m: FamilyMember): TreePerson {
  return {
    id: m.personId,
    fullName: displayName(m.fullName),
    relationshipLabel: displayName(m.relationship, "Relative"),
    photoUrl: m.photoUrl,
    isLiving: m.isLiving,
    gender: m.gender ?? null,
  };
}

function memorialToTreePerson(memorial: Memorial): TreePerson {
  return {
    id: "memorial",
    fullName: displayName(memorial.fullName, "Memorial person"),
    relationshipLabel: memorial.knownAs
      ? `Known as ${memorial.knownAs}`
      : "In memory",
    photoUrl: memorial.profilePhotoUrl,
    isLiving: false,
    isMemorial: true,
    gender: memorial.gender ?? null,
  };
}

export function expectedSpouseLabel(
  memorialGender?: Memorial["gender"]
): "Husband" | "Wife" | "Spouse" {
  if (memorialGender === "female") return "Husband";
  if (memorialGender === "male") return "Wife";
  return "Spouse";
}

function normalizeSpouseLabel(
  member: FamilyMember,
  memorialGender?: Memorial["gender"]
): string {
  if (member.relationshipGroup === "spouse" && !member.parentPersonId) {
    const expected = expectedSpouseLabel(memorialGender);
    if (HUSBAND_RE.test(member.relationship)) return "Husband";
    if (WIFE_RE.test(member.relationship)) return "Wife";
    return expected;
  }
  return member.relationship;
}

function findMainSpouse(
  members: FamilyMember[],
  memorialGender?: Memorial["gender"]
): TreePerson | null {
  const spouses = sortByOrder(
    members.filter(
      (m) =>
        m.relationshipGroup === "spouse" &&
        !m.parentPersonId &&
        !m.spousePersonId
    )
  );
  if (spouses.length === 0) {
    const linked = sortByOrder(
      members.filter(
        (m) => m.relationshipGroup === "spouse" && !m.parentPersonId
      )
    );
    if (linked.length === 0) return null;
    const s = linked[0];
    return {
      ...toTreePerson(s),
      relationshipLabel: normalizeSpouseLabel(s, memorialGender),
    };
  }
  const s = spouses[0];
  return {
    ...toTreePerson(s),
    relationshipLabel: normalizeSpouseLabel(s, memorialGender),
  };
}

function buildParentPair(
  members: FamilyMember[],
  side: "deceased" | "partner"
): ParentPair {
  const sideParents = sortByOrder(
    members.filter((m) => {
      if (m.relationshipGroup !== "parent") return false;
      return inferParentSide(m) === side;
    })
  );

  let father =
    sideParents.find((m) => inferParentRole(m) === "father") ?? null;
  let mother =
    sideParents.find((m) => inferParentRole(m) === "mother") ?? null;

  if (!father && !mother && sideParents.length > 0) {
    const [first, second] = sideParents;
    father = first;
    mother = second ?? null;
  }

  return {
    father: father ? toTreePerson(father) : null,
    mother: mother ? toTreePerson(mother) : null,
  };
}

function findSpouseFor(
  personId: string,
  members: FamilyMember[]
): FamilyMember | null {
  const direct = members.find(
    (m) =>
      m.relationshipGroup === "spouse" &&
      (m.spousePersonId === personId || m.parentPersonId === personId)
  );
  if (direct) return direct;

  const person = members.find((m) => m.personId === personId);
  if (person?.spousePersonId) {
    return members.find((m) => m.personId === person.spousePersonId) ?? null;
  }
  return null;
}

function buildSubtree(
  person: FamilyMember,
  members: FamilyMember[],
  memorialGender?: Memorial["gender"]
): SubtreeNode {
  const spouseMember = findSpouseFor(person.personId, members);
  const spouse = spouseMember
    ? {
        ...toTreePerson(spouseMember),
        relationshipLabel:
          spouseMember.relationshipGroup === "spouse"
            ? spouseMember.parentPersonId || spouseMember.spousePersonId
              ? spouseMember.relationship
              : normalizeSpouseLabel(spouseMember, memorialGender)
            : spouseMember.relationship,
      }
    : null;

  const children = sortByOrder(
    members.filter(
      (m) =>
        m.relationshipGroup === "child" && m.parentPersonId === person.personId
    )
  );

  return {
    person: toTreePerson(person),
    spouse,
    children: children.map((c) => buildSubtree(c, members, memorialGender)),
  };
}

export type ParentsGenerationSlot =
  | { kind: "sibling"; order: number; node: SubtreeNode }
  | {
      kind: "memorial";
      order: number;
      deceased: TreePerson;
      spouse: TreePerson | null;
      children: SubtreeNode[];
    };

function compareGenerationSlots(
  a: ParentsGenerationSlot,
  b: ParentsGenerationSlot
): number {
  if (a.order !== b.order) return a.order - b.order;
  if (a.kind === "memorial" && b.kind !== "memorial") return -1;
  if (b.kind === "memorial" && a.kind !== "memorial") return 1;
  const nameA =
    a.kind === "memorial" ? a.deceased.fullName : a.node.person.fullName;
  const nameB =
    b.kind === "memorial" ? b.deceased.fullName : b.node.person.fullName;
  return nameA.localeCompare(nameB);
}

export function buildParentsGenerationSlots(
  memorial: Memorial,
  members: FamilyMember[],
  children: SubtreeNode[],
  deceased: TreePerson,
  spouse: TreePerson | null
): ParentsGenerationSlot[] {
  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const siblings = sortByOrder(
    members.filter((m) => (m.relationshipGroup ?? "other") === "sibling")
  );

  const slots: ParentsGenerationSlot[] = siblings.map((s) => ({
    kind: "sibling",
    order: siblingBirthOrder(s),
    node: buildSubtree(s, members, memorial.gender),
  }));

  slots.push({
    kind: "memorial",
    order: memorialOrder,
    deceased,
    spouse,
    children,
  });

  return slots.sort(compareGenerationSlots);
}

export function familyTreeOrderKey(
  memorial: Memorial,
  members: FamilyMember[]
): string {
  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const siblingPart = members
    .filter((m) => m.relationshipGroup === "sibling")
    .sort((a, b) => a.personId.localeCompare(b.personId))
    .map((m) => `${m.personId}:${m.sortOrder ?? 0}`)
    .join(",");
  return `m${memorialOrder}|${siblingPart}`;
}

export type FamilyTreeLayout = {
  deceased: TreePerson;
  spouse: TreePerson | null;
  deceasedParents: ParentPair;
  partnerParents: ParentPair;
  children: SubtreeNode[];
  parentsGenerationSlots: ParentsGenerationSlot[];
  memorialSiblingOrder: number;
  others: TreePerson[];
};

export function buildFamilyTreeLayout(
  memorial: Memorial,
  members: FamilyMember[]
): FamilyTreeLayout {
  const deceased = memorialToTreePerson(memorial);
  const spouse = findMainSpouse(members, memorial.gender);
  const deceasedParents = buildParentPair(members, "deceased");
  const partnerParents = buildParentPair(members, "partner");

  const mainChildren = sortByOrder(
    members.filter(
      (m) => m.relationshipGroup === "child" && !m.parentPersonId
    )
  );

  const children = mainChildren.map((c) =>
    buildSubtree(c, members, memorial.gender)
  );

  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const parentsGenerationSlots = buildParentsGenerationSlots(
    memorial,
    members,
    children,
    deceased,
    spouse
  );

  const others = sortByOrder(
    members
      .filter((m) => {
        const g = m.relationshipGroup ?? "other";
        return g === "other";
      })
      .map(toTreePerson)
  );

  return {
    deceased,
    spouse,
    deceasedParents,
    partnerParents,
    children,
    parentsGenerationSlots,
    memorialSiblingOrder: memorialOrder,
    others,
  };
}

export function hasDeceasedParents(layout: FamilyTreeLayout): boolean {
  return (
    layout.deceasedParents.father != null ||
    layout.deceasedParents.mother != null
  );
}

export function treeHasContent(layout: FamilyTreeLayout): boolean {
  return (
    layout.spouse != null ||
    layout.deceasedParents.father != null ||
    layout.deceasedParents.mother != null ||
    layout.partnerParents.father != null ||
    layout.partnerParents.mother != null ||
    layout.children.length > 0 ||
    layout.parentsGenerationSlots.some((s) => s.kind === "sibling") ||
    layout.others.length > 0
  );
}
