import type {
  FamilyImportPreviewPerson,
  FamilyMember,
} from "@/lib/types";

export const TREE_MEMORIAL_ID = "memorial";
export const SOURCE_MEMORIAL_TEMP_ID = "__source_memorial__";

export function treeIdToImportTempId(treeId: string): string {
  return treeId === TREE_MEMORIAL_ID ? SOURCE_MEMORIAL_TEMP_ID : treeId;
}

export function importTempIdToTreeId(tempId: string): string {
  return tempId === SOURCE_MEMORIAL_TEMP_ID ? TREE_MEMORIAL_ID : tempId;
}

function spouseOf(
  members: FamilyMember[],
  personId: string
): FamilyMember | null {
  const person = members.find((member) => member.personId === personId);
  if (person?.spousePersonId) {
    const linked = members.find(
      (member) => member.personId === person.spousePersonId
    );
    if (linked) return linked;
  }
  return (
    members.find(
      (member) =>
        member.spousePersonId === personId ||
        (member.relationshipGroup === "spouse" &&
          member.parentPersonId === personId)
    ) ?? null
  );
}

function childrenOf(
  members: FamilyMember[],
  parentIds: Set<string>
): FamilyMember[] {
  return members.filter(
    (member) =>
      member.relationshipGroup !== "spouse" &&
      Boolean(member.parentPersonId) &&
      parentIds.has(member.parentPersonId as string)
  );
}

function previewSpouseTempId(
  people: FamilyImportPreviewPerson[],
  tempId: string
): string | null {
  const person = people.find((row) => row.tempId === tempId);
  if (person?.spouseTempId) return person.spouseTempId;
  return people.find((row) => row.spouseTempId === tempId)?.tempId ?? null;
}

/** All descendants via parentTempId (includes great-grandchildren and "other" rows). */
export function descendantTempIdsFromPreview(
  people: FamilyImportPreviewPerson[],
  rootTempId: string
): string[] {
  const childrenByParent = new Map<string, string[]>();
  for (const person of people) {
    if (!person.parentTempId) continue;
    const list = childrenByParent.get(person.parentTempId) ?? [];
    list.push(person.tempId);
    childrenByParent.set(person.parentTempId, list);
  }

  const ids = new Set<string>();
  const queue = [rootTempId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (ids.has(id)) continue;
    ids.add(id);
    const spouseId = previewSpouseTempId(people, id);
    if (spouseId) ids.add(spouseId);
    const parentKeys = new Set<string>([id]);
    if (spouseId) parentKeys.add(spouseId);
    for (const parentKey of parentKeys) {
      for (const childId of childrenByParent.get(parentKey) ?? []) {
        queue.push(childId);
      }
    }
  }
  return [...ids];
}

function memorialPartner(members: FamilyMember[]): FamilyMember | null {
  return (
    members.find(
      (member) =>
        member.relationshipGroup === "spouse" && !member.spousePersonId
    ) ?? null
  );
}

function memorialChildren(
  members: FamilyMember[],
  partnerId?: string | null
): FamilyMember[] {
  return members.filter((member) => {
    if (member.relationshipGroup === "spouse") return false;
    if (!member.parentPersonId) {
      return member.relationshipGroup === "child" || member.relationshipGroup === "other";
    }
    return Boolean(partnerId && member.parentPersonId === partnerId);
  });
}

/** Chosen person, their partner, descendants, and each descendant's partner. */
export function descendantBranchTreeIds(
  members: FamilyMember[],
  rootTreeId: string
): string[] {
  const ids = new Set<string>();
  const queue: string[] = [];

  if (rootTreeId === TREE_MEMORIAL_ID) {
    ids.add(TREE_MEMORIAL_ID);
    const partner = memorialPartner(members);
    if (partner) ids.add(partner.personId);
    for (const child of memorialChildren(members, partner?.personId)) {
      queue.push(child.personId);
    }
  } else {
    queue.push(rootTreeId);
  }

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (ids.has(id)) continue;
    ids.add(id);
    const spouse = spouseOf(members, id);
    if (spouse) ids.add(spouse.personId);
    const parentIds = new Set<string>([id]);
    if (spouse) parentIds.add(spouse.personId);
    for (const child of childrenOf(members, parentIds)) {
      queue.push(child.personId);
    }
  }

  return [...ids];
}

export type ImportIncludeGroup =
  | "parents"
  | "partner"
  | "siblings"
  | "siblingChildren"
  | "descendants"
  | "others"
  | "all";

export function importGroupTempIds(
  people: FamilyImportPreviewPerson[],
  group: ImportIncludeGroup
): string[] {
  const siblingIds = new Set(
    people
      .filter((person) => person.relationshipGroup === "sibling")
      .map((person) => person.tempId)
  );
  if (group === "all") return people.map((person) => person.tempId);
  if (group === "descendants") {
    const seeds = people
      .filter((person) => {
        const rel = person.relationshipGroup ?? "other";
        if (person.parentTempId) return false;
        if (rel === "parent" || rel === "sibling" || rel === "spouse") return false;
        if (rel === "child") return true;
        return rel === "other";
      })
      .map((person) => person.tempId);
    const collected = new Set<string>();
    for (const seed of seeds) {
      for (const id of descendantTempIdsFromPreview(people, seed)) {
        collected.add(id);
      }
    }
    return people
      .filter((person) => {
        if (!collected.has(person.tempId)) return false;
        if (!person.parentTempId) return true;
        return !siblingIds.has(person.parentTempId);
      })
      .map((person) => person.tempId);
  }
  return people
    .filter((person) => {
      const rel = person.relationshipGroup ?? "other";
      if (group === "parents") return rel === "parent";
      if (group === "partner") {
        return rel === "spouse" && !person.spouseTempId;
      }
      if (group === "siblings") return rel === "sibling";
      if (group === "siblingChildren") {
        return Boolean(person.parentTempId && siblingIds.has(person.parentTempId));
      }
      return (
        rel === "other" ||
        (rel === "spouse" && Boolean(person.spouseTempId))
      );
    })
    .map((person) => person.tempId);
}

/** Select person + descendants; click again removes that branch (import / preview trees). */
export function toggleHierarchySelection(
  members: FamilyMember[],
  selected: string[],
  personId: string
): string[] {
  const branch = descendantBranchTreeIds(members, personId);
  if (selected.includes(personId)) {
    const next = new Set(selected);
    for (const id of branch) next.delete(id);
    return [...next];
  }
  return [...new Set([...selected, ...branch])];
}

export function toggleIncludedPerson(
  people: FamilyImportPreviewPerson[],
  included: string[],
  tempId: string
): string[] {
  const branch =
    tempId === SOURCE_MEMORIAL_TEMP_ID
      ? descendantBranchTreeIds(
          previewPeopleToMembers(people, "selection"),
          TREE_MEMORIAL_ID
        ).map(treeIdToImportTempId)
      : descendantTempIdsFromPreview(people, tempId);
  if (included.includes(tempId)) {
    const next = new Set(included);
    for (const id of branch) next.delete(id);
    return [...next];
  }
  return [...new Set([...included, ...branch])];
}

export function previewPeopleToMembers(
  people: FamilyImportPreviewPerson[],
  memorialId: string
): FamilyMember[] {
  return people.map((person) => ({
    personId: person.tempId,
    memorialId,
    fullName: person.fullName,
    relationship: person.relationshipLabel,
    relationshipGroup: person.relationshipGroup ?? "other",
    parentSide: person.parentSide ?? null,
    parentRole: person.parentRole ?? null,
    parentPersonId: person.parentTempId ?? null,
    spousePersonId: person.spouseTempId ?? null,
    gender: person.gender ?? null,
    sortOrder: person.sortOrder ?? null,
    dateOfBirth: person.dateOfBirth ?? null,
    isLiving: person.isLiving ?? true,
    linkedMemorialId: person.linkedMemorialId ?? null,
    linkedMemorialSlug: person.linkedMemorialSlug ?? null,
  }));
}

export async function loadMemorialFamilyTree(source: {
  memorialId: string;
  slug: string;
}): Promise<{ memorial: import("@/lib/types").Memorial; people: FamilyMember[] }> {
  const { api } = await import("@/lib/api");
  try {
    const [memorial, people] = await Promise.all([
      api.memorials.getPublic(source.slug),
      api.memorials.listPeoplePublic(source.memorialId),
    ]);
    return { memorial, people };
  } catch {
    const [memorial, people] = await Promise.all([
      api.memorials.get(source.memorialId),
      api.people.list(source.memorialId),
    ]);
    return { memorial, people };
  }
}
