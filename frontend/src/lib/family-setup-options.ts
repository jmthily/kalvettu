import type { FamilyMember, Memorial } from "@/lib/types";

export type PartnerRelationshipOption = {
  value: string;
  label: string;
};

export type TreeTileRole =
  | "memorial"
  | "main_partner"
  | "child"
  | "child_partner"
  | "parent"
  | "sibling";

export type TreeTileContext = {
  personId: string;
  fullName: string;
  role: TreeTileRole;
  childParentId?: string;
  hasPartner: boolean;
  member?: FamilyMember;
};

export type TreeAddAction = "partner" | "child" | "sibling" | "family";

/** Partner relationship labels shown based on memorial person gender */
export function partnerRelationshipOptions(
  memorialGender?: Memorial["gender"]
): PartnerRelationshipOption[] {
  if (memorialGender === "female") {
    return [
      { value: "Husband", label: "Husband" },
      { value: "Spouse", label: "Spouse" },
      { value: "Partner", label: "Partner" },
      { value: "Kanavan", label: "Kanavan (கணவன்)" },
    ];
  }
  if (memorialGender === "male") {
    return [
      { value: "Wife", label: "Wife" },
      { value: "Spouse", label: "Spouse" },
      { value: "Partner", label: "Partner" },
      { value: "Manaivi", label: "Manaivi (மனைவி)" },
    ];
  }
  return [
    { value: "Spouse", label: "Spouse" },
    { value: "Partner", label: "Partner" },
    { value: "Husband", label: "Husband" },
    { value: "Wife", label: "Wife" },
  ];
}

export function defaultPartnerRelationship(
  memorialGender?: Memorial["gender"]
): string {
  return partnerRelationshipOptions(memorialGender)[0]?.value ?? "Spouse";
}

export function memorialPersonLabel(memorial: Memorial): string {
  return memorial.knownAs || memorial.fullName.split(" ")[0] || memorial.fullName;
}

export function childPartnerRelationshipOptions(
  child: FamilyMember
): PartnerRelationshipOption[] {
  const isDaughter =
    child.gender === "female" ||
    /\b(daughter|pengal|magal|akka|thangachi)\b/i.test(child.relationship);
  const isSon =
    child.gender === "male" ||
    /\b(son|magan|anna|thambi)\b/i.test(child.relationship);

  if (isSon) {
    return [
      { value: "Daughter-in-law", label: "Daughter-in-law (மருமகள்)" },
      { value: "Wife", label: "Wife" },
      { value: "Spouse", label: "Spouse" },
      { value: "Partner", label: "Partner" },
    ];
  }
  if (isDaughter) {
    return [
      { value: "Son-in-law", label: "Son-in-law (மருமகன்)" },
      { value: "Husband", label: "Husband" },
      { value: "Spouse", label: "Spouse" },
      { value: "Partner", label: "Partner" },
    ];
  }
  return [
    { value: "Spouse", label: "Spouse" },
    { value: "Partner", label: "Partner" },
  ];
}

/** Partner of memorial person's sibling (in-law to memorial person). */
export function siblingPartnerRelationshipOptions(
  sibling: FamilyMember
): PartnerRelationshipOption[] {
  const isBrother =
    sibling.gender === "male" ||
    /\b(brother|anna|thambi|aniyan)\b/i.test(sibling.relationship);
  const isSister =
    sibling.gender === "female" ||
    /\b(sister|akka|thangachi|tangai)\b/i.test(sibling.relationship);

  if (isBrother) {
    return [
      { value: "Sister-in-law", label: "Sister-in-law (அண்ணி)" },
      { value: "Wife", label: "Wife" },
      { value: "Spouse", label: "Spouse" },
      { value: "Partner", label: "Partner" },
    ];
  }
  if (isSister) {
    return [
      { value: "Brother-in-law", label: "Brother-in-law (மைத்துனர்)" },
      { value: "Husband", label: "Husband" },
      { value: "Spouse", label: "Spouse" },
      { value: "Partner", label: "Partner" },
    ];
  }
  return [
    { value: "Brother-in-law", label: "Brother-in-law (மைத்துனர்)" },
    { value: "Sister-in-law", label: "Sister-in-law (அண்ணி)" },
    { value: "Spouse", label: "Spouse" },
    { value: "Partner", label: "Partner" },
  ];
}

export function findMainPartner(members: FamilyMember[]): FamilyMember | undefined {
  return (
    members.find(
      (m) =>
        m.relationshipGroup === "spouse" &&
        !m.spousePersonId &&
        !m.parentPersonId
    ) ??
    members.find(
      (m) => m.relationshipGroup === "spouse" && !m.parentPersonId
    )
  );
}

export function findSpouseOf(
  personId: string,
  members: FamilyMember[]
): FamilyMember | undefined {
  return (
    members.find(
      (m) =>
        m.relationshipGroup === "spouse" &&
        (m.spousePersonId === personId || m.parentPersonId === personId)
    ) ??
    members.find((m) => {
      const person = members.find((p) => p.personId === personId);
      return person?.spousePersonId === m.personId;
    })
  );
}

export function getTileContext(
  personId: string,
  memorial: Memorial,
  members: FamilyMember[]
): TreeTileContext | null {
  if (personId === "memorial") {
    return {
      personId: "memorial",
      fullName: memorial.fullName,
      role: "memorial",
      hasPartner: Boolean(findMainPartner(members)),
    };
  }

  const member = members.find((m) => m.personId === personId);
  if (!member) return null;

  if (member.relationshipGroup === "parent") {
    return {
      personId,
      fullName: member.fullName,
      role: "parent",
      hasPartner: false,
      member,
    };
  }

  if (member.relationshipGroup === "sibling") {
    return {
      personId,
      fullName: member.fullName,
      role: "sibling",
      hasPartner: Boolean(findSpouseOf(personId, members)),
      member,
    };
  }

  const mainPartner = findMainPartner(members);
  if (
    member.relationshipGroup === "spouse" &&
    mainPartner?.personId === personId
  ) {
    return {
      personId,
      fullName: member.fullName,
      role: "main_partner",
      hasPartner: true,
      member,
    };
  }

  if (member.relationshipGroup === "spouse" && member.spousePersonId) {
    return {
      personId,
      fullName: member.fullName,
      role: "child_partner",
      childParentId: member.spousePersonId,
      hasPartner: true,
      member,
    };
  }

  if (member.relationshipGroup === "child") {
    return {
      personId,
      fullName: member.fullName,
      role: "child",
      childParentId: member.parentPersonId ?? undefined,
      hasPartner: Boolean(findSpouseOf(personId, members)),
      member,
    };
  }

  return {
    personId,
    fullName: member.fullName,
    role: "child",
    hasPartner: Boolean(findSpouseOf(personId, members)),
    member,
  };
}

export function availableActions(ctx: TreeTileContext): TreeAddAction[] {
  if (ctx.role === "parent") return [];

  const actions: TreeAddAction[] = [];
  if (!ctx.hasPartner && ctx.role !== "child_partner") {
    actions.push("partner");
  }
  actions.push("child");
  if (
    ctx.role === "memorial" ||
    ctx.role === "main_partner" ||
    ctx.role === "child"
  ) {
    actions.push("sibling");
    actions.push("family");
  }
  return actions;
}

export function childRelationshipOptions(): PartnerRelationshipOption[] {
  return [
    { value: "Son", label: "Son" },
    { value: "Daughter", label: "Daughter" },
    { value: "Magan", label: "Magan (மகன்)" },
    { value: "Magal", label: "Magal (மகள்)" },
  ];
}

function greats(count: number): string {
  return "Great-".repeat(count);
}

/**
 * Relationship options for a new descendant, by generation below the
 * memorial person (auto): 1 = Son/Daughter, 2 = Grandson/Granddaughter,
 * 3 = Great-grand…, 4 = Great-great-grand… Sibling line: Nephew/Niece,
 * Grandnephew/Grandniece, Great-grandnephew/…
 */
export function descendantRelationshipOptions(
  generation: number,
  line: "memorial" | "sibling" = "memorial"
): PartnerRelationshipOption[] {
  if (line === "sibling") {
    if (generation <= 1) {
      return [
        { value: "Nephew", label: "Nephew" },
        { value: "Niece", label: "Niece" },
        { value: "Marumagan", label: "Marumagan (மருமகன்)" },
        { value: "Marumagal", label: "Marumagal (மருமகள்)" },
      ];
    }
    const prefix = generation === 2 ? "Grand" : `${greats(generation - 2)}grand`;
    return [
      { value: `${prefix}nephew`, label: `${prefix}nephew` },
      { value: `${prefix}niece`, label: `${prefix}niece` },
    ];
  }

  if (generation <= 1) return childRelationshipOptions();
  if (generation === 2) {
    return [
      { value: "Grandson", label: "Grandson" },
      { value: "Granddaughter", label: "Granddaughter" },
      { value: "Peran", label: "Peran (பேரன்)" },
      { value: "Pethi", label: "Pethi (பேத்தி)" },
    ];
  }
  const prefix = `${greats(generation - 2)}grand`;
  const options: PartnerRelationshipOption[] = [
    { value: `${prefix}son`, label: `${prefix}son` },
    { value: `${prefix}daughter`, label: `${prefix}daughter` },
  ];
  if (generation === 3) {
    options.push(
      { value: "Kollu Peran", label: "Kollu Peran (கொள்ளுப்பேரன்)" },
      { value: "Kollu Pethi", label: "Kollu Pethi (கொள்ளுப்பேத்தி)" }
    );
  }
  if (generation === 4) {
    options.push(
      { value: "Ellu Peran", label: "Ellu Peran (எள்ளுப்பேரன்)" },
      { value: "Ellu Pethi", label: "Ellu Pethi (எள்ளுப்பேத்தி)" }
    );
  }
  return options;
}

/** Generation (below the memorial person) of a family member in the tree. */
function descendantGenerationOf(
  member: FamilyMember,
  members: FamilyMember[]
): { generation: number; line: "memorial" | "sibling" } {
  if (member.relationshipGroup === "sibling") {
    return { generation: 0, line: "sibling" };
  }
  let generation = 1;
  let current: FamilyMember | undefined = member;
  const seen = new Set<string>();
  while (current?.parentPersonId && !seen.has(current.personId)) {
    seen.add(current.personId);
    const parent: FamilyMember | undefined = members.find(
      (m) => m.personId === current!.parentPersonId
    );
    if (!parent) break;
    if (parent.relationshipGroup === "child") {
      generation += 1;
      current = parent;
      continue;
    }
    if (parent.relationshipGroup === "sibling") {
      return { generation, line: "sibling" };
    }
    break;
  }
  return { generation, line: "memorial" };
}

/** Options for "Add child" on a tree tile, based on who was clicked. */
export function childRelationshipOptionsForContext(
  ctx: TreeTileContext,
  members: FamilyMember[]
): PartnerRelationshipOption[] {
  if (ctx.role === "memorial" || ctx.role === "main_partner") {
    return descendantRelationshipOptions(1, "memorial");
  }
  if (ctx.role === "sibling") {
    return descendantRelationshipOptions(1, "sibling");
  }
  if (ctx.role === "child_partner") {
    const parent = members.find((m) => m.personId === ctx.childParentId);
    if (!parent) return descendantRelationshipOptions(1, "memorial");
    const { generation, line } = descendantGenerationOf(parent, members);
    return descendantRelationshipOptions(generation + 1, line);
  }
  if (ctx.role === "child" && ctx.member) {
    const { generation, line } = descendantGenerationOf(ctx.member, members);
    return descendantRelationshipOptions(generation + 1, line);
  }
  return childRelationshipOptions();
}

export function siblingRelationshipOptions(
  role: TreeTileRole
): PartnerRelationshipOption[] {
  if (role === "memorial") {
    return [
      { value: "Brother", label: "Brother" },
      { value: "Sister", label: "Sister" },
      { value: "Anna", label: "Anna (அண்ணா)" },
      { value: "Akka", label: "Akka (அக்கா)" },
      { value: "Thambi", label: "Thambi (தம்பி)" },
      { value: "Thangachi", label: "Thangachi (தங்கை)" },
    ];
  }
  if (role === "main_partner") {
    return [
      { value: "Brother-in-law", label: "Partner's brother (Brother-in-law)" },
      { value: "Sister-in-law", label: "Partner's sister (Sister-in-law)" },
      { value: "Anna", label: "Anna (அண்ணா) — partner's side" },
      { value: "Akka", label: "Akka (அக்கா) — partner's side" },
      { value: "Thambi", label: "Thambi (தம்பி) — partner's side" },
      { value: "Thangachi", label: "Thangachi (தங்கை) — partner's side" },
    ];
  }
  return [
    { value: "Son", label: "Son" },
    { value: "Daughter", label: "Daughter" },
    { value: "Brother", label: "Brother" },
    { value: "Sister", label: "Sister" },
  ];
}

export function findParent(
  members: FamilyMember[],
  side: "deceased" | "partner",
  role: "father" | "mother"
): FamilyMember | undefined {
  return members.find((m) => {
    if (m.relationshipGroup !== "parent") return false;
    const sideMatch =
      m.parentSide === side || (!m.parentSide && side === "deceased");
    const roleMatch =
      m.parentRole === role ||
      (role === "father" && /\b(father|appa|appan)\b/i.test(m.relationship)) ||
      (role === "mother" && /\b(mother|amma|ammah)\b/i.test(m.relationship));
    return sideMatch && roleMatch;
  });
}

export type FamilySetupState = {
  memorialGender: "" | "male" | "female" | "other";
  hasPartner: boolean | null;
  partnerName: string;
  partnerRelationship: string;
  partnerIsLiving: boolean;
  addDeceasedParents: boolean | null;
  deceasedFatherName: string;
  deceasedMotherName: string;
  deceasedFatherLiving: boolean;
  deceasedMotherLiving: boolean;
  addPartnerParents: boolean | null;
  partnerFatherName: string;
  partnerMotherName: string;
  partnerFatherLiving: boolean;
  partnerMotherLiving: boolean;
};

export function buildSetupStateFromMembers(
  memorial: Memorial,
  members: FamilyMember[]
): FamilySetupState {
  const partner = findMainPartner(members);
  const df = findParent(members, "deceased", "father");
  const dm = findParent(members, "deceased", "mother");
  const pf = findParent(members, "partner", "father");
  const pm = findParent(members, "partner", "mother");

  return {
    memorialGender: memorial.gender ?? "",
    hasPartner: partner ? true : members.some((m) => m.relationshipGroup === "spouse")
      ? true
      : null,
    partnerName: partner?.fullName ?? "",
    partnerRelationship:
      partner?.relationship ?? defaultPartnerRelationship(memorial.gender),
    partnerIsLiving: partner?.isLiving ?? true,
    addDeceasedParents: df || dm ? true : null,
    deceasedFatherName: df?.fullName ?? "",
    deceasedMotherName: dm?.fullName ?? "",
    deceasedFatherLiving: df?.isLiving ?? false,
    deceasedMotherLiving: dm?.isLiving ?? false,
    addPartnerParents: pf || pm ? true : partner ? null : null,
    partnerFatherName: pf?.fullName ?? "",
    partnerMotherName: pm?.fullName ?? "",
    partnerFatherLiving: pf?.isLiving ?? false,
    partnerMotherLiving: pm?.isLiving ?? false,
  };
}

export function emptySetupState(memorial: Memorial): FamilySetupState {
  return {
    memorialGender: memorial.gender ?? "",
    hasPartner: null,
    partnerName: "",
    partnerRelationship: defaultPartnerRelationship(memorial.gender),
    partnerIsLiving: true,
    addDeceasedParents: null,
    deceasedFatherName: "",
    deceasedMotherName: "",
    deceasedFatherLiving: false,
    deceasedMotherLiving: false,
    addPartnerParents: null,
    partnerFatherName: "",
    partnerMotherName: "",
    partnerFatherLiving: false,
    partnerMotherLiving: false,
  };
}
