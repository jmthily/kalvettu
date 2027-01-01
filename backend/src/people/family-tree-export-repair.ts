import type { FamilyTreeExportPersonDto } from './dto/family-tree-transfer.dto';
import {
  fillMissingParentTempIdsFromGraph,
  normalizeFamilyTreeImportPeople,
  SOURCE_MEMORIAL_TEMP_ID,
  type RerootSourceMemorial,
} from './family-tree-reroot';
import { assignTreeTiers } from './family-tree-tiers';

export function normalizeFamilyName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function inferRelationshipGroupFromLabel(
  label: string,
  current?: FamilyTreeExportPersonDto['relationshipGroup'],
): FamilyTreeExportPersonDto['relationshipGroup'] {
  if (
    current === 'parent' ||
    current === 'spouse' ||
    current === 'sibling' ||
    current === 'child'
  ) {
    return current;
  }
  const text = label.trim();
  if (!text) return current ?? 'other';
  if (/\b(spouse|wife|husband|son-in-law|daughter-in-law|in[- ]?law|manaivi|kanavan|mappillai)\b/i.test(text)) {
    if (!/\b(grand|niece|nephew)\b/i.test(text)) return 'spouse';
  }
  if (/\b(father|mother|parent|appa|amma|appan)\b/i.test(text)) return 'parent';
  if (
    /\b(brother|sister|sibling)\b/i.test(text) &&
    !/\bin[- ]?law\b/i.test(text) &&
    !/\b(grand|niece|nephew)\b/i.test(text)
  ) {
    return 'sibling';
  }
  if (
    /\b(grand\s*(son|daughter|child|niece|nephew)|grandniece|grandnephew|niece|nephew|son|daughter|child)\b/i.test(
      text,
    )
  ) {
    return 'child';
  }
  if (/(\u0bae\u0b95\u0ba9\u0bcd|\u0bae\u0b95\u0bb3\u0bcd|\u0baa\u0bc7\u0bb0\u0bcd|\u0bae\u0bca\u0b9e\u0bcd\u0b9a\u0bbf|\u0b87\u0bb3\u0bb5\u0bc8)/.test(text)) {
    return 'child';
  }
  return current ?? 'other';
}

function findByName(
  people: FamilyTreeExportPersonDto[],
  fullName: string,
): FamilyTreeExportPersonDto | undefined {
  const key = normalizeFamilyName(fullName);
  return people.find((person) => normalizeFamilyName(person.fullName) === key);
}

/** Copy missing parentTempId from a reference export (e.g. Kandappar) by matching names. */
export function enrichParentLinksFromReference(
  people: FamilyTreeExportPersonDto[],
  reference: FamilyTreeExportPersonDto[],
): FamilyTreeExportPersonDto[] {
  const refByName = new Map(
    reference.map((person) => [normalizeFamilyName(person.fullName), person]),
  );

  return people.map((person) => {
    if (person.parentTempId) return person;

    const ref = refByName.get(normalizeFamilyName(person.fullName));
    if (!ref?.parentTempId) return person;

    const refParent = reference.find((row) => row.tempId === ref.parentTempId);
    if (!refParent) return person;

    const targetParent = findByName(people, refParent.fullName);
    if (!targetParent) return person;

    return {
      ...person,
      relationshipGroup: 'child',
      parentTempId: targetParent.tempId,
    };
  });
}

export function repairFamilyTreeExportPeople(
  people: FamilyTreeExportPersonDto[],
  reference?: FamilyTreeExportPersonDto[],
  source?: RerootSourceMemorial,
): FamilyTreeExportPersonDto[] {
  let working = people;
  if (source?.fullName?.trim()) {
    working = fillMissingParentTempIdsFromGraph(source, working);
  }

  const byId = new Map(working.map((person) => [person.tempId, person]));

  let repaired: FamilyTreeExportPersonDto[] = working.map((person) => {
    const group = inferRelationshipGroupFromLabel(
      person.relationshipLabel,
      person.relationshipGroup,
    );
    let parentTempId = person.parentTempId ?? null;
    const spouseTempId = person.spouseTempId ?? null;

    if (group === 'parent' || group === 'sibling') {
      parentTempId = null;
    } else if (group === 'spouse') {
      parentTempId = null;
    } else if (group === 'child' && parentTempId) {
      if (!byId.has(parentTempId)) parentTempId = null;
      if (parentTempId === person.tempId) parentTempId = null;
    }

    if (
      group === 'spouse' &&
      parentTempId &&
      (parentTempId === spouseTempId ||
        parentTempId === person.tempId)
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

  if (reference?.length) {
    const refRows = source?.fullName?.trim()
      ? fillMissingParentTempIdsFromGraph(source, reference)
      : reference;
    repaired = enrichParentLinksFromReference(repaired, refRows);
  }

  return normalizeFamilyTreeImportPeople(repaired, null);
}

/** Same repair + anchor normalize used for import-from preview and POST import. */
export function finalizeMemorialImportPeople(
  people: FamilyTreeExportPersonDto[],
  options: {
    anchorTempId?: string | null;
    source?: RerootSourceMemorial;
    reference?: FamilyTreeExportPersonDto[];
  },
): FamilyTreeExportPersonDto[] {
  const repaired = repairFamilyTreeExportPeople(
    people,
    options.reference,
    options.source,
  );
  return assignTreeTiers(
    normalizeFamilyTreeImportPeople(repaired, options.anchorTempId ?? null),
  );
}

export function linkedSourceMemorialId(
  people: FamilyTreeExportPersonDto[],
): string | null {
  const linked = people.find(
    (person) => person.tempId === SOURCE_MEMORIAL_TEMP_ID,
  );
  return linked?.linkedMemorialId?.trim() || null;
}