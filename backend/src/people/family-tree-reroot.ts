import type { FamilyTreeExportPersonDto } from './dto/family-tree-transfer.dto';
import { bestFamilyNameMatch } from './family-name-match';

export const SOURCE_MEMORIAL_TEMP_ID = '__source_memorial__';

export type RerootSourceMemorial = {
  memorialId: string;
  slug: string;
  fullName: string;
  tamilName?: string | null;
  knownAs?: string | null;
  gender?: 'male' | 'female' | 'other' | null;
};

type GraphNode = {
  id: string;
  fullName: string;
  gender?: 'male' | 'female' | 'other' | null;
  isLiving: boolean;
  dateOfBirth?: string | null;
  sortOrder?: number;
  original?: FamilyTreeExportPersonDto;
  parentIds: Set<string>;
  childIds: Set<string>;
  spouseIds: Set<string>;
  siblingIds: Set<string>;
};

function addEdge(map: Map<string, GraphNode>, a: string, b: string, key: 'parentIds' | 'childIds' | 'spouseIds' | 'siblingIds') {
  map.get(a)?.[key].add(b);
}

function linkParentChild(nodes: Map<string, GraphNode>, parentId: string, childId: string) {
  if (!nodes.has(parentId) || !nodes.has(childId) || parentId === childId) return;
  addEdge(nodes, parentId, childId, 'childIds');
  addEdge(nodes, childId, parentId, 'parentIds');
}

function linkSpouses(nodes: Map<string, GraphNode>, a: string, b: string) {
  if (!nodes.has(a) || !nodes.has(b) || a === b) return;
  addEdge(nodes, a, b, 'spouseIds');
  addEdge(nodes, b, a, 'spouseIds');
}

function linkSiblings(nodes: Map<string, GraphNode>, a: string, b: string) {
  if (!nodes.has(a) || !nodes.has(b) || a === b) return;
  addEdge(nodes, a, b, 'siblingIds');
  addEdge(nodes, b, a, 'siblingIds');
}

function mainPartnerId(people: FamilyTreeExportPersonDto[]): string | undefined {
  return people.find(
    (person) =>
      person.relationshipGroup === 'spouse' && !person.spouseTempId,
  )?.tempId;
}

export function buildFamilyGraph(
  source: RerootSourceMemorial,
  people: FamilyTreeExportPersonDto[],
): Map<string, GraphNode> {
  const nodes = new Map<string, GraphNode>();
  nodes.set(SOURCE_MEMORIAL_TEMP_ID, {
    id: SOURCE_MEMORIAL_TEMP_ID,
    fullName: source.fullName,
    gender: source.gender ?? null,
    isLiving: false,
    parentIds: new Set(),
    childIds: new Set(),
    spouseIds: new Set(),
    siblingIds: new Set(),
  });

  for (const person of people) {
    nodes.set(person.tempId, {
      id: person.tempId,
      fullName: person.fullName,
      gender: person.gender ?? null,
      isLiving: person.isLiving ?? true,
      dateOfBirth: person.dateOfBirth,
      sortOrder: person.sortOrder,
      original: person,
      parentIds: new Set(),
      childIds: new Set(),
      spouseIds: new Set(),
      siblingIds: new Set(),
    });
  }

  const partnerId = mainPartnerId(people);

  for (const person of people) {
    const group = person.relationshipGroup ?? 'other';
    if (group === 'parent') {
      const childId =
        person.parentSide === 'partner' && partnerId
          ? partnerId
          : SOURCE_MEMORIAL_TEMP_ID;
      linkParentChild(nodes, person.tempId, childId);
    }
    if (group === 'spouse') {
      linkSpouses(
        nodes,
        person.tempId,
        person.spouseTempId || SOURCE_MEMORIAL_TEMP_ID,
      );
    }
    if (group === 'sibling') {
      linkSiblings(
        nodes,
        person.tempId,
        person.parentSide === 'partner' && partnerId
          ? partnerId
          : SOURCE_MEMORIAL_TEMP_ID,
      );
    }
    if (group === 'child') {
      if (person.parentTempId) {
        linkParentChild(nodes, person.parentTempId, person.tempId);
        const parent = people.find((p) => p.tempId === person.parentTempId);
        if (parent?.spouseTempId) {
          linkParentChild(nodes, parent.spouseTempId, person.tempId);
        }
      } else {
        linkParentChild(nodes, SOURCE_MEMORIAL_TEMP_ID, person.tempId);
        if (partnerId) linkParentChild(nodes, partnerId, person.tempId);
      }
    }
  }

  for (const node of nodes.values()) {
    const parents = [...node.parentIds];
    for (const parentId of parents) {
      for (const siblingId of nodes.get(parentId)?.childIds ?? []) {
        if (siblingId !== node.id) linkSiblings(nodes, node.id, siblingId);
      }
    }
  }

  return nodes;
}

function parentRoleOf(
  node: GraphNode,
): 'father' | 'mother' | undefined {
  if (node.original?.parentRole) return node.original.parentRole;
  if (node.gender === 'male') return 'father';
  if (node.gender === 'female') return 'mother';
  return undefined;
}

function labelFor(
  group: FamilyTreeExportPersonDto['relationshipGroup'],
  node: GraphNode,
  fallback?: string,
): string {
  if (group === 'parent') {
    const role = parentRoleOf(node);
    if (role === 'father') return 'Father';
    if (role === 'mother') return 'Mother';
    return 'Parent';
  }
  if (group === 'spouse') {
    if (node.gender === 'male') return 'Husband';
    if (node.gender === 'female') return 'Wife';
    return 'Spouse';
  }
  if (group === 'sibling') {
    if (node.gender === 'male') return 'Brother';
    if (node.gender === 'female') return 'Sister';
    return 'Sibling';
  }
  if (group === 'child') {
    if (node.gender === 'male') return 'Son';
    if (node.gender === 'female') return 'Daughter';
    return 'Child';
  }
  return fallback?.trim() || 'Relative';
}

function isDescendantOf(
  ancestorId: string,
  nodeId: string,
  nodes: Map<string, GraphNode>,
): boolean {
  const seen = new Set<string>();
  const queue = [...(nodes.get(ancestorId)?.childIds ?? [])];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    if (id === nodeId) return true;
    for (const childId of nodes.get(id)?.childIds ?? []) queue.push(childId);
  }
  return false;
}

function descendantParentTempId(
  node: GraphNode,
  anchorTempId: string,
  nodes: Map<string, GraphNode>,
): string | undefined {
  if (node.parentIds.has(anchorTempId)) return undefined;
  const parents = [...node.parentIds].filter((parentId) => parentId !== anchorTempId);
  const bloodParent = parents.find((parentId) => {
    const parent = nodes.get(parentId);
    if (!parent) return false;
    return (
      parent.parentIds.size > 0 ||
      nodes.get(anchorTempId)?.childIds.has(parentId) ||
      nodes.get(anchorTempId)?.siblingIds.has(parentId) ||
      isDescendantOf(anchorTempId, parentId, nodes)
    );
  });
  return bloodParent ?? parents[0];
}

function descendantSpouseTempId(
  node: GraphNode,
  anchorTempId: string,
  nodes: Map<string, GraphNode>,
): string | undefined {
  const anchor = nodes.get(anchorTempId);
  return [...node.spouseIds].find((spouseId) => {
    if (spouseId === anchorTempId) return false;
    return (
      Boolean(anchor?.childIds.has(spouseId)) ||
      Boolean(anchor?.siblingIds.has(spouseId)) ||
      isDescendantOf(anchorTempId, spouseId, nodes)
    );
  });
}

function otherLabel(anchor: GraphNode, node: GraphNode, nodes: Map<string, GraphNode>): string {
  const anchorParents = [...anchor.parentIds];
  if (anchorParents.some((parentId) => nodes.get(parentId)?.parentIds.has(node.id))) {
    if (node.gender === 'male') return 'Grandfather';
    if (node.gender === 'female') return 'Grandmother';
    return 'Grandparent';
  }
  if ([...anchor.childIds].some((childId) => nodes.get(childId)?.childIds.has(node.id))) {
    if (node.gender === 'male') return 'Grandson';
    if (node.gender === 'female') return 'Granddaughter';
    return 'Grandchild';
  }
  return node.original?.relationshipLabel?.trim() || 'Relative';
}

export function suggestRerootAnchor(
  source: RerootSourceMemorial,
  people: FamilyTreeExportPersonDto[],
  target: { fullName: string; tamilName?: string | null; knownAs?: string | null },
): string | null {
  const targetNames = [target.fullName, target.tamilName, target.knownAs];
  if (
    bestFamilyNameMatch(targetNames, [
      source.fullName,
      source.tamilName,
      source.knownAs,
    ]) === 'exact'
  ) {
    return SOURCE_MEMORIAL_TEMP_ID;
  }
  const exact = people.find(
    (person) => bestFamilyNameMatch(targetNames, [person.fullName]) === 'exact',
  );
  if (exact) return exact.tempId;
  if (
    bestFamilyNameMatch(targetNames, [
      source.fullName,
      source.tamilName,
      source.knownAs,
    ]) === 'partial'
  ) {
    return SOURCE_MEMORIAL_TEMP_ID;
  }
  const partial = people.find(
    (person) => bestFamilyNameMatch(targetNames, [person.fullName]) === 'partial',
  );
  return partial?.tempId ?? null;
}

export function rerootFamilyTree(
  source: RerootSourceMemorial,
  people: FamilyTreeExportPersonDto[],
  anchorTempId: string,
): FamilyTreeExportPersonDto[] {
  if (anchorTempId === SOURCE_MEMORIAL_TEMP_ID) {
    return people.map((person) => ({ ...person }));
  }

  const nodes = buildFamilyGraph(source, people);
  const anchor = nodes.get(anchorTempId);
  if (!anchor) {
    throw new Error('That person is not on the source family tree');
  }

  const remapped: FamilyTreeExportPersonDto[] = [];
  for (const node of nodes.values()) {
    if (node.id === anchorTempId) continue;

    const linkedParent = descendantParentTempId(node, anchorTempId, nodes);
    const linkedSpouse = descendantSpouseTempId(node, anchorTempId, nodes);
    let group: FamilyTreeExportPersonDto['relationshipGroup'] = 'other';
    if (anchor.spouseIds.has(node.id)) group = 'spouse';
    else if (anchor.parentIds.has(node.id)) group = 'parent';
    else if (anchor.siblingIds.has(node.id)) group = 'sibling';
    else if (isDescendantOf(anchorTempId, node.id, nodes) || linkedParent) {
      group = 'child';
    } else if (linkedSpouse) group = 'spouse';

    const resolvedParentTempId =
      group === 'child'
        ? descendantParentTempId(node, anchorTempId, nodes)
        : group === 'spouse'
          ? descendantSpouseTempId(node, anchorTempId, nodes)
          : undefined;

    const spouseTempId =
      group === 'spouse' && node.spouseIds.has(anchorTempId)
        ? undefined
        : group === 'spouse'
          ? descendantSpouseTempId(node, anchorTempId, nodes) ??
            [...node.spouseIds].find((id) => id !== anchorTempId)
          : [...node.spouseIds].find((id) => id !== anchorTempId);

    const entry: FamilyTreeExportPersonDto = {
      tempId: node.id,
      fullName: node.fullName,
      relationshipLabel:
        group === 'other'
          ? otherLabel(anchor, node, nodes)
          : labelFor(group, node, node.original?.relationshipLabel),
      relationshipGroup: group,
      parentSide: group === 'sibling' || group === 'parent' ? 'deceased' : undefined,
      parentRole: group === 'parent' ? parentRoleOf(node) : undefined,
      parentTempId: resolvedParentTempId ?? null,
      spouseTempId: spouseTempId ?? null,
      gender: node.gender ?? undefined,
      sortOrder: node.sortOrder ?? node.original?.sortOrder,
      dateOfBirth: node.dateOfBirth ?? node.original?.dateOfBirth ?? null,
      isLiving: node.id === SOURCE_MEMORIAL_TEMP_ID ? false : node.isLiving,
      notes: node.original?.notes ?? null,
      linkedMemorialId:
        node.id === SOURCE_MEMORIAL_TEMP_ID
          ? source.memorialId
          : node.original?.linkedMemorialId ?? null,
      linkedMemorialSlug:
        node.id === SOURCE_MEMORIAL_TEMP_ID
          ? source.slug
          : node.original?.linkedMemorialSlug ?? null,
    };
    remapped.push(entry);
  }

  return remapped;
}

/**
 * People in one branch: the chosen person, their partner, every descendant,
 * and each descendant's partner. Parents, siblings, and other branches are left out.
 */
export function descendantBranchIds(
  source: RerootSourceMemorial,
  people: FamilyTreeExportPersonDto[],
  rootTempId: string,
): Set<string> {
  const nodes = buildFamilyGraph(source, people);
  if (!nodes.has(rootTempId)) {
    throw new Error('That person is not on the source family tree');
  }

  const ids = new Set<string>();
  const queue = [rootTempId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (ids.has(id)) continue;
    ids.add(id);
    const node = nodes.get(id);
    if (!node) continue;
    for (const spouseId of node.spouseIds) ids.add(spouseId);
    for (const childId of node.childIds) queue.push(childId);
  }
  return ids;
}

export function filterToDescendantBranch<T extends { tempId: string }>(
  remapped: T[],
  source: RerootSourceMemorial,
  people: FamilyTreeExportPersonDto[],
  rootTempId: string,
  memorialAnchorTempId: string,
): T[] {
  const branchIds = descendantBranchIds(source, people, rootTempId);
  return remapped.filter(
    (person) =>
      branchIds.has(person.tempId) && person.tempId !== memorialAnchorTempId,
  );
}

export type ImportPersonMapping = {
  tempId: string;
  include: boolean;
  relationshipGroup?: FamilyTreeExportPersonDto['relationshipGroup'];
  relationshipLabel?: string;
};

function parentRoleFromGender(
  gender?: FamilyTreeExportPersonDto['gender'] | null,
): 'father' | 'mother' | undefined {
  if (gender === 'male') return 'father';
  if (gender === 'female') return 'mother';
  return undefined;
}

/** Apply the admin's include / relationship decisions after reroot. */
export function applyImportMappings(
  people: FamilyTreeExportPersonDto[],
  mappings?: ImportPersonMapping[],
): FamilyTreeExportPersonDto[] {
  if (!mappings?.length) return people.map((person) => ({ ...person }));

  const byId = new Map(mappings.map((mapping) => [mapping.tempId, mapping]));
  const included = people.filter((person) => byId.get(person.tempId)?.include !== false);
  const includedIds = new Set(included.map((person) => person.tempId));

  return included.map((person) => {
    const mapping = byId.get(person.tempId);
    const group = mapping?.relationshipGroup ?? person.relationshipGroup ?? 'other';
    const label = mapping?.relationshipLabel?.trim() || person.relationshipLabel;
    const next: FamilyTreeExportPersonDto = {
      ...person,
      relationshipGroup: group,
      relationshipLabel: label,
    };

    if (group === 'parent') {
      next.parentSide = next.parentSide ?? 'deceased';
      next.parentRole = next.parentRole ?? parentRoleFromGender(person.gender);
      next.parentTempId = null;
    } else if (group === 'sibling') {
      next.parentSide = 'deceased';
      next.parentRole = undefined;
      next.parentTempId = null;
    } else if (group === 'spouse') {
      next.parentSide = undefined;
      next.parentRole = undefined;
    } else if (group === 'other') {
      next.parentSide = undefined;
      next.parentRole = undefined;
    }

    if (next.parentTempId && !includedIds.has(next.parentTempId)) {
      next.parentTempId = null;
    }
    if (next.spouseTempId && !includedIds.has(next.spouseTempId)) {
      next.spouseTempId = null;
    }
    return next;
  });
}
