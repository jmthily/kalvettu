import type { FamilyMember, FamilyTreeExportPerson } from "@/lib/types";

export function normalizeFamilyName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function inferRelationshipGroupFromLabel(
  label: string,
  current?: FamilyTreeExportPerson["relationshipGroup"]
): FamilyTreeExportPerson["relationshipGroup"] {
  if (
    current === "parent" ||
    current === "spouse" ||
    current === "sibling" ||
    current === "child"
  ) {
    return current;
  }
  const text = label.trim();
  if (!text) return current ?? "other";
  if (
    /\b(spouse|wife|husband|son-in-law|daughter-in-law|in[- ]?law|manaivi|kanavan|mappillai)\b/i.test(
      text
    )
  ) {
    if (!/\b(grand|niece|nephew)\b/i.test(text)) return "spouse";
  }
  if (/\b(father|mother|parent|appa|amma|appan)\b/i.test(text)) return "parent";
  if (
    /\b(brother|sister|sibling)\b/i.test(text) &&
    !/\bin[- ]?law\b/i.test(text) &&
    !/\b(grand|niece|nephew)\b/i.test(text)
  ) {
    return "sibling";
  }
  if (
    /\b(grand\s*(son|daughter|child|niece|nephew)|grandniece|grandnephew|niece|nephew|son|daughter|child)\b/i.test(
      text
    )
  ) {
    return "child";
  }
  if (/(\u0bae\u0b95\u0ba9\u0bcd|\u0bae\u0b95\u0bb3\u0bcd|\u0baa\u0bc7\u0bb0\u0bcd|\u0b87\u0bb3\u0bb5\u0bc8)/.test(text)) {
    return "child";
  }
  return current ?? "other";
}

export function expandSelectionWithAncestors(
  members: FamilyMember[],
  selectedIds: Iterable<string>
): string[] {
  const selected = new Set(selectedIds);
  const byId = new Map(members.map((member) => [member.personId, member]));
  const queue = [...selected];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const member = byId.get(id);
    const parentId = member?.parentPersonId;
    if (parentId && !selected.has(parentId)) {
      selected.add(parentId);
      queue.push(parentId);
    }
  }
  return [...selected];
}

function findByName(
  people: FamilyTreeExportPerson[],
  fullName: string
): FamilyTreeExportPerson | undefined {
  const key = normalizeFamilyName(fullName);
  return people.find(
    (person) => normalizeFamilyName(person.fullName) === key
  );
}

export function repairFamilyTreeExportPeople(
  people: FamilyTreeExportPerson[]
): FamilyTreeExportPerson[] {
  const byId = new Map(people.map((person) => [person.tempId, person]));

  const repaired = people.map((person) => {
    const group = inferRelationshipGroupFromLabel(
      person.relationshipLabel,
      person.relationshipGroup
    );
    let parentTempId = person.parentTempId ?? null;
    const spouseTempId = person.spouseTempId ?? null;

    if (group === "parent" || group === "sibling" || group === "spouse") {
      parentTempId = null;
    } else if (group === "child" && parentTempId) {
      if (!byId.has(parentTempId)) parentTempId = null;
    }

    if (
      group === "spouse" &&
      parentTempId &&
      parentTempId === spouseTempId
    ) {
      parentTempId = null;
    }

    return {
      ...person,
      relationshipGroup: group,
      parentTempId,
      spouseTempId: spouseTempId && byId.has(spouseTempId) ? spouseTempId : null,
    };
  });

  return finalizeExportPeople(repaired);
}

function finalizeExportPeople(
  people: FamilyTreeExportPerson[]
): FamilyTreeExportPerson[] {
  const includedIds = new Set(people.map((person) => person.tempId));
  const childrenByParent = new Map<string, string[]>();
  for (const person of people) {
    if (!person.parentTempId) continue;
    const list = childrenByParent.get(person.parentTempId) ?? [];
    list.push(person.tempId);
    childrenByParent.set(person.parentTempId, list);
  }

  return people.map((person) => {
    const group = person.relationshipGroup ?? "other";
    const parentTempId =
      person.parentTempId && includedIds.has(person.parentTempId)
        ? person.parentTempId
        : null;

    if (group === "parent" || group === "sibling") {
      return { ...person, parentTempId: null };
    }
    if (group === "spouse") {
      return {
        ...person,
        parentTempId: null,
        spouseTempId:
          person.spouseTempId && includedIds.has(person.spouseTempId)
            ? person.spouseTempId
            : null,
      };
    }

    const hasChildrenInBatch =
      (childrenByParent.get(person.tempId)?.length ?? 0) > 0;
    const shouldBeChild =
      Boolean(parentTempId) || hasChildrenInBatch || group === "child";

    return {
      ...person,
      relationshipGroup: shouldBeChild ? "child" : group,
      parentTempId,
      spouseTempId:
        person.spouseTempId && includedIds.has(person.spouseTempId)
          ? person.spouseTempId
          : null,
    };
  });
}