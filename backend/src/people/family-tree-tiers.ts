import type { FamilyTreeExportPersonDto } from './dto/family-tree-transfer.dto';
import type { RelationshipGroup } from './dto/person.dto';

/** Same rows everywhere: layout, export, import, include toggles. */
export const FAMILY_TREE_TIERS = [
  'parent_memorial',
  'parent_partner',
  'partner',
  'sibling_memorial',
  'sibling_partner',
  'child_memorial',
  'child_sibling',
  'grandchild_memorial',
  'grandchild_sibling',
  'great_grandchild_memorial',
  'great_grandchild_sibling',
  'other',
] as const;

export type FamilyTreeTier = (typeof FAMILY_TREE_TIERS)[number];

export type ImportTierGroup =
  | 'parents'
  | 'partner'
  | 'siblings'
  | 'memorial_children'
  | 'sibling_children'
  | 'memorial_grandchildren'
  | 'sibling_grandchildren'
  | 'memorial_great_grandchildren'
  | 'sibling_great_grandchildren'
  | 'all';

type Row = Pick<
  FamilyTreeExportPersonDto,
  'tempId' | 'relationshipGroup' | 'parentSide' | 'parentTempId'
>;

function childrenByParent(people: Row[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const person of people) {
    if (!person.parentTempId) continue;
    const list = map.get(person.parentTempId) ?? [];
    list.push(person.tempId);
    map.set(person.parentTempId, list);
  }
  return map;
}

/** Classify one person relative to memorial couple + sibling rows. */
export function inferTreeTier(
  person: Row,
  people: Row[],
): FamilyTreeTier {
  const group = (person.relationshipGroup ?? 'other') as RelationshipGroup;
  const byId = new Map(people.map((row) => [row.tempId, row]));
  const siblings = new Set(
    people
      .filter((row) => row.relationshipGroup === 'sibling')
      .map((row) => row.tempId),
  );

  if (group === 'parent') {
    return person.parentSide === 'partner' ? 'parent_partner' : 'parent_memorial';
  }
  if (group === 'spouse') return 'partner';
  if (group === 'sibling') {
    return person.parentSide === 'partner' ? 'sibling_partner' : 'sibling_memorial';
  }

  const depthMemo = new Map<string, { branch: 'memorial' | 'sibling'; depth: number }>();
  const depthOf = (
    tempId: string,
  ): { branch: 'memorial' | 'sibling'; depth: number } => {
    const cached = depthMemo.get(tempId);
    if (cached) return cached;
    const row = byId.get(tempId);
    if (!row) {
      const empty = { branch: 'memorial' as const, depth: 0 };
      depthMemo.set(tempId, empty);
      return empty;
    }
    if (!row.parentTempId) {
      const root = { branch: 'memorial' as const, depth: 1 };
      depthMemo.set(tempId, root);
      return root;
    }
    if (siblings.has(row.parentTempId)) {
      const underSibling = depthOf(row.parentTempId);
      const next = {
        branch: 'sibling' as const,
        depth: (siblings.has(row.parentTempId) ? 0 : underSibling.depth) + 1,
      };
      depthMemo.set(tempId, next);
      return next;
    }
    const up = depthOf(row.parentTempId);
    const next = { branch: up.branch, depth: up.depth + 1 };
    depthMemo.set(tempId, next);
    return next;
  };

  const { branch, depth } = depthOf(person.tempId);

  if (depth <= 0 && group !== 'child') return 'other';
  if (branch === 'sibling') {
    if (depth <= 1) return 'child_sibling';
    if (depth === 2) return 'grandchild_sibling';
    if (depth >= 3) return 'great_grandchild_sibling';
    return 'other';
  }
  if (depth <= 1) return 'child_memorial';
  if (depth === 2) return 'grandchild_memorial';
  if (depth >= 3) return 'great_grandchild_memorial';
  return 'other';
}

export function assignTreeTiers<T extends FamilyTreeExportPersonDto>(
  people: T[],
): (T & { treeTier: FamilyTreeTier })[] {
  return people.map((person) => ({
    ...person,
    treeTier: inferTreeTier(person, people),
  }));
}

const TIER_GROUPS: Record<ImportTierGroup, FamilyTreeTier[] | 'all'> = {
  parents: ['parent_memorial', 'parent_partner'],
  partner: ['partner'],
  siblings: ['sibling_memorial', 'sibling_partner'],
  memorial_children: ['child_memorial'],
  sibling_children: ['child_sibling'],
  memorial_grandchildren: ['grandchild_memorial'],
  sibling_grandchildren: ['grandchild_sibling'],
  memorial_great_grandchildren: ['great_grandchild_memorial'],
  sibling_great_grandchildren: ['great_grandchild_sibling'],
  all: 'all',
};

export function importTempIdsForTierGroup(
  people: Array<Row & { treeTier?: FamilyTreeTier }>,
  group: ImportTierGroup,
): string[] {
  const withTiers = people.every((row) => row.treeTier)
    ? people
    : assignTreeTiers(people as FamilyTreeExportPersonDto[]);

  if (group === 'all') {
    return withTiers.map((row) => row.tempId);
  }
  const allowed = new Set(TIER_GROUPS[group]);
  return withTiers
    .filter((row) => row.treeTier && allowed.has(row.treeTier))
    .map((row) => row.tempId);
}

/** Enough structure that the setup wizard (gender / partner / parents) is not required. */
export function familyTreeHasFoundation(
  people: Array<Pick<FamilyTreeExportPersonDto, 'relationshipGroup' | 'parentSide'>>,
): boolean {
  let hasPartner = false;
  let memorialParents = 0;
  let partnerParents = 0;
  for (const person of people) {
    const group = person.relationshipGroup ?? 'other';
    if (group === 'spouse') hasPartner = true;
    if (group === 'parent' && person.parentSide === 'partner') partnerParents += 1;
    if (group === 'parent' && person.parentSide !== 'partner') memorialParents += 1;
  }
  return hasPartner || memorialParents >= 1 || partnerParents >= 2;
}