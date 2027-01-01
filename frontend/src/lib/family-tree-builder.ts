import { SOURCE_MEMORIAL_TEMP_ID } from "@/lib/family-import-tree";
import type { FamilyMember, Memorial } from "@/lib/types";
import { sortByOrder } from "@/lib/family-groups";
import {
  resolveMemorialSiblingOrder,
  resolvePartnerSiblingOrder,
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
  linkedMemorialSlug?: string | null;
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

export type SiblingSlot = {
  side: "deceased" | "partner";
  order: number;
  node: SubtreeNode;
};

/** @deprecated Prefer memorialSiblings / partnerSiblings */
export type ParentsGenerationSlot =
  | { kind: "sibling"; order: number; node: SubtreeNode }
  | {
      kind: "memorial";
      order: number;
      deceased: TreePerson;
      spouse: TreePerson | null;
      children: SubtreeNode[];
    };

const FATHER_RE = /\b(father|appa|appan|dad|daddy|thatha)\b/i;
const MOTHER_RE = /\b(mother|amma|ammah|mom|mummy)\b/i;
const HUSBAND_RE = /\b(husband|kanavan|mappillai)\b/i;
const WIFE_RE = /\b(wife|manaivi|pengal)\b/i;
const PARTNER_SIBLING_RE =
  /\b(brother[- ]?in[- ]?law|sister[- ]?in[- ]?law|partner.?s?\s+(brother|sister)|in[- ]?law)\b/i;

/** Split partner onto its own row when this many people would share one generation. */
const SPLIT_GENERATION_THRESHOLD = 5;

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

/** Memorial-side vs partner-side siblings (reuses parentSide when set). */
export function inferSiblingSide(
  member: FamilyMember
): "deceased" | "partner" {
  if (member.parentSide === "partner" || member.parentSide === "deceased") {
    return member.parentSide;
  }
  if (PARTNER_SIBLING_RE.test(member.relationship)) return "partner";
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
    linkedMemorialSlug: m.linkedMemorialSlug ?? null,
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

function findMainSpouseMember(members: FamilyMember[]): FamilyMember | null {
  const spouses = sortByOrder(
    members.filter(
      (m) =>
        m.relationshipGroup === "spouse" &&
        !m.parentPersonId &&
        !m.spousePersonId
    )
  );
  if (spouses.length > 0) return spouses[0];
  const linked = sortByOrder(
    members.filter(
      (m) => m.relationshipGroup === "spouse" && !m.parentPersonId
    )
  );
  return linked[0] ?? null;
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
        m.parentPersonId === person.personId &&
        m.relationshipGroup !== "spouse" &&
        m.relationshipGroup !== "parent" &&
        m.personId !== person.personId
    )
  );

  return {
    person: toTreePerson(person),
    spouse,
    children: children.map((c) => buildSubtree(c, members, memorialGender)),
  };
}

function buildSiblingSlots(
  members: FamilyMember[],
  side: "deceased" | "partner",
  memorialGender?: Memorial["gender"]
): SiblingSlot[] {
  const siblings = sortByOrder(
    members.filter(
      (m) =>
        (m.relationshipGroup ?? "other") === "sibling" &&
        inferSiblingSide(m) === side
    )
  );

  return siblings
    .map((s) => ({
      side,
      order: siblingBirthOrder(s),
      node: buildSubtree(s, members, memorialGender),
    }))
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.node.person.fullName.localeCompare(b.node.person.fullName);
    });
}

/**
 * Legacy combined slots (memorial + memorial-side siblings only).
 * Partner sits separately so the UI can split rows.
 */
export function buildParentsGenerationSlots(
  memorial: Memorial,
  members: FamilyMember[],
  children: SubtreeNode[],
  deceased: TreePerson,
  spouse: TreePerson | null
): ParentsGenerationSlot[] {
  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const memorialSiblings = buildSiblingSlots(members, "deceased", memorial.gender);

  const slots: ParentsGenerationSlot[] = memorialSiblings.map((s) => ({
    kind: "sibling",
    order: s.order,
    node: s.node,
  }));

  slots.push({
    kind: "memorial",
    order: memorialOrder,
    deceased,
    spouse,
    children,
  });

  return slots.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    if (a.kind === "memorial" && b.kind !== "memorial") return -1;
    if (b.kind === "memorial" && a.kind !== "memorial") return 1;
    const nameA =
      a.kind === "memorial" ? a.deceased.fullName : a.node.person.fullName;
    const nameB =
      b.kind === "memorial" ? b.deceased.fullName : b.node.person.fullName;
    return nameA.localeCompare(nameB);
  });
}

export function familyTreeOrderKey(
  memorial: Memorial,
  members: FamilyMember[]
): string {
  const memorialOrder = resolveMemorialSiblingOrder(memorial);
  const siblingPart = members
    .filter((m) => m.relationshipGroup === "sibling")
    .sort((a, b) => a.personId.localeCompare(b.personId))
    .map((m) => `${m.personId}:${m.sortOrder ?? 0}:${m.parentSide ?? ""}`)
    .join(",");
  return `m${memorialOrder}|${siblingPart}`;
}

export type FamilyTreeLayout = {
  deceased: TreePerson;
  spouse: TreePerson | null;
  deceasedParents: ParentPair;
  partnerParents: ParentPair;
  /** Kids & grandkids of the memorial couple only (shown under memorial). */
  children: SubtreeNode[];
  memorialSiblings: SiblingSlot[];
  partnerSiblings: SiblingSlot[];
  /** True when partner + their siblings should sit on a separate row. */
  splitPartnerRow: boolean;
  memorialSiblingOrder: number;
  /** Partner's birth order among their siblings (1 = eldest). */
  partnerSiblingOrder: number;
  /** Legacy combined view — kept for any older callers. */
  parentsGenerationSlots: ParentsGenerationSlot[];
  others: TreePerson[];
};

export function buildFamilyTreeLayout(
  memorial: Memorial,
  members: FamilyMember[]
): FamilyTreeLayout {
  const deceased = memorialToTreePerson(memorial);
  const spouseMember = findMainSpouseMember(members);
  const spouse = spouseMember
    ? {
        ...toTreePerson(spouseMember),
        relationshipLabel: normalizeSpouseLabel(spouseMember, memorial.gender),
      }
    : null;
  const deceasedParents = buildParentPair(members, "deceased");
  const partnerParents = buildParentPair(members, "partner");

  const memberIds = new Set(members.map((m) => m.personId));
  const spouseId = spouseMember?.personId ?? null;
  const memberById = new Map(members.map((m) => [m.personId, m]));
  const sourceMemorialMember = members.find(
    (m) => m.personId === SOURCE_MEMORIAL_TEMP_ID
  );
  const sourceMemorialId =
    sourceMemorialMember &&
    sourceMemorialMember.personId !== spouseId
      ? sourceMemorialMember.personId
      : null;

  function isDescendantOfMember(
    member: FamilyMember,
    ancestorId: string
  ): boolean {
    const seen = new Set<string>();
    let cur: FamilyMember | undefined = member;
    while (cur) {
      if (cur.personId === ancestorId) return true;
      const parentId = cur.parentPersonId;
      if (!parentId || seen.has(cur.personId)) break;
      seen.add(cur.personId);
      cur = memberById.get(parentId);
    }
    return false;
  }

  /** Direct children of the memorial couple (often stored with parentPersonId = spouse). */
  function isMemorialCoupleRootChild(m: FamilyMember): boolean {
    if (m.relationshipGroup === "spouse" || m.relationshipGroup === "parent") {
      return false;
    }
    if (
      sourceMemorialId &&
      (m.personId === sourceMemorialId ||
        isDescendantOfMember(m, sourceMemorialId))
    ) {
      return false;
    }
    if (m.parentPersonId) {
      const parent = memberById.get(m.parentPersonId);
      if (
        parent &&
        (parent.relationshipGroup === "sibling" ||
          parent.relationshipGroup === "parent")
      ) {
        return false;
      }
    }
    const group = m.relationshipGroup ?? "other";
    if (group !== "child" && group !== "other") return false;
    if (!m.parentPersonId) return true;
    if (spouseId && m.parentPersonId === spouseId) return true;
    return false;
  }

  const mainChildren = sortByOrder(
    members.filter((m) => {
      if (isMemorialCoupleRootChild(m)) return true;
      if (m.relationshipGroup === "spouse" || m.relationshipGroup === "parent") {
        return false;
      }
      if (m.parentPersonId && memberIds.has(m.parentPersonId)) {
        return false;
      }
      const group = m.relationshipGroup ?? "other";
      return group === "child" || group === "other";
    })
  );

  const children = mainChildren.map((c) =>
    buildSubtree(c, members, memorial.gender)
  );

  const memorialSiblingOrder = resolveMemorialSiblingOrder(memorial);
  const partnerSiblingOrder = resolvePartnerSiblingOrder(spouseMember);
  let memorialSiblings = buildSiblingSlots(members, "deceased", memorial.gender);
  const partnerSiblings = buildSiblingSlots(members, "partner", memorial.gender);

  if (
    sourceMemorialMember &&
    sourceMemorialId &&
    !memorialSiblings.some(
      (slot) => slot.node.person.id === sourceMemorialMember.personId
    )
  ) {
    memorialSiblings = [
      ...memorialSiblings,
      {
        side: "deceased" as const,
        order: memorialSiblings.length + 1,
        node: buildSubtree(sourceMemorialMember, members, memorial.gender),
      },
    ].sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.node.person.fullName.localeCompare(b.node.person.fullName);
    });
  }

  const combinedCount =
    memorialSiblings.length +
    1 +
    (spouse ? 1 : 0) +
    partnerSiblings.length;
  const splitPartnerRow =
    Boolean(spouse) &&
    (combinedCount > SPLIT_GENERATION_THRESHOLD ||
      (memorialSiblings.length >= 2 && partnerSiblings.length >= 1));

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
        if (g !== "other") return false;
        if (isMemorialCoupleRootChild(m)) return false;
        if (m.parentPersonId && memberIds.has(m.parentPersonId)) return false;
        return true;
      })
      .map(toTreePerson)
  );

  return {
    deceased,
    spouse,
    deceasedParents,
    partnerParents,
    children,
    memorialSiblings,
    partnerSiblings,
    splitPartnerRow,
    memorialSiblingOrder,
    partnerSiblingOrder,
    parentsGenerationSlots,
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
    layout.memorialSiblings.length > 0 ||
    layout.partnerSiblings.length > 0 ||
    layout.others.length > 0
  );
}
