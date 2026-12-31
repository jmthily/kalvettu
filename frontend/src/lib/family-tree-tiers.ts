import type { FamilyImportPreviewPerson, FamilyMember } from "@/lib/types";

/** Keep in sync with backend/src/people/family-tree-tiers.ts */
export const FAMILY_TREE_TIERS = [
  "parent_memorial",
  "parent_partner",
  "partner",
  "sibling_memorial",
  "sibling_partner",
  "child_memorial",
  "child_sibling",
  "grandchild_memorial",
  "grandchild_sibling",
  "great_grandchild_memorial",
  "great_grandchild_sibling",
  "other",
] as const;

export type FamilyTreeTier = (typeof FAMILY_TREE_TIERS)[number];

export type ImportTierGroup =
  | "parents"
  | "partner"
  | "siblings"
  | "memorial_children"
  | "sibling_children"
  | "memorial_grandchildren"
  | "sibling_grandchildren"
  | "memorial_great_grandchildren"
  | "sibling_great_grandchildren"
  | "all";

type Row = {
  tempId: string;
  relationshipGroup?: FamilyMember["relationshipGroup"];
  parentSide?: FamilyMember["parentSide"];
  parentTempId?: string | null;
  parentPersonId?: string | null;
};

function parentId(row: Row): string | null | undefined {
  return row.parentTempId ?? row.parentPersonId;
}

export function inferTreeTier(person: Row, people: Row[]): FamilyTreeTier {
  const group = person.relationshipGroup ?? "other";
  const byId = new Map(people.map((row) => [row.tempId, row]));
  const siblings = new Set(
    people
      .filter((row) => row.relationshipGroup === "sibling")
      .map((row) => row.tempId)
  );

  if (group === "parent") {
    return person.parentSide === "partner" ? "parent_partner" : "parent_memorial";
  }
  if (group === "spouse") return "partner";
  if (group === "sibling") {
    return person.parentSide === "partner" ? "sibling_partner" : "sibling_memorial";
  }

  const depthMemo = new Map<string, { branch: "memorial" | "sibling"; depth: number }>();
  const depthOf = (
    tempId: string
  ): { branch: "memorial" | "sibling"; depth: number } => {
    const cached = depthMemo.get(tempId);
    if (cached) return cached;
    const row = byId.get(tempId);
    if (!row) {
      const empty = { branch: "memorial" as const, depth: 0 };
      depthMemo.set(tempId, empty);
      return empty;
    }
    const parent = parentId(row);
    if (!parent) {
      const root = { branch: "memorial" as const, depth: 1 };
      depthMemo.set(tempId, root);
      return root;
    }
    if (siblings.has(parent)) {
      const underSibling = depthOf(parent);
      const next = {
        branch: "sibling" as const,
        depth: (siblings.has(parent) ? 0 : underSibling.depth) + 1,
      };
      depthMemo.set(tempId, next);
      return next;
    }
    const up = depthOf(parent);
    const next = { branch: up.branch, depth: up.depth + 1 };
    depthMemo.set(tempId, next);
    return next;
  };

  const { branch, depth } = depthOf(person.tempId);

  if (depth <= 0 && group !== "child") return "other";
  if (branch === "sibling") {
    if (depth <= 1) return "child_sibling";
    if (depth === 2) return "grandchild_sibling";
    if (depth >= 3) return "great_grandchild_sibling";
    return "other";
  }
  if (depth <= 1) return "child_memorial";
  if (depth === 2) return "grandchild_memorial";
  if (depth >= 3) return "great_grandchild_memorial";
  return "other";
}

export function assignTreeTiers<T extends Row>(people: T[]): (T & { treeTier: FamilyTreeTier })[] {
  return people.map((person) => ({
    ...person,
    treeTier: inferTreeTier(person, people),
  }));
}

const TIER_GROUPS: Record<ImportTierGroup, FamilyTreeTier[] | "all"> = {
  parents: ["parent_memorial", "parent_partner"],
  partner: ["partner"],
  siblings: ["sibling_memorial", "sibling_partner"],
  memorial_children: ["child_memorial"],
  sibling_children: ["child_sibling"],
  memorial_grandchildren: ["grandchild_memorial"],
  sibling_grandchildren: ["grandchild_sibling"],
  memorial_great_grandchildren: ["great_grandchild_memorial"],
  sibling_great_grandchildren: ["great_grandchild_sibling"],
  all: "all",
};

export function importTempIdsForTierGroup(
  people: Array<FamilyImportPreviewPerson & { treeTier?: FamilyTreeTier }>,
  group: ImportTierGroup
): string[] {
  const normalized = people.map((row) => ({
    ...row,
    tempId: row.tempId,
    parentTempId: row.parentTempId ?? null,
  }));
  const withTiers = people.every((row) => row.treeTier)
    ? normalized
    : assignTreeTiers(normalized);

  if (group === "all") {
    return withTiers.map((row) => row.tempId);
  }
  const allowed = new Set(TIER_GROUPS[group]);
  return withTiers
    .filter((row) => row.treeTier && allowed.has(row.treeTier))
    .map((row) => row.tempId);
}

export function familyTreeHasFoundation(
  members: Array<Pick<FamilyMember, "relationshipGroup" | "parentSide">>
): boolean {
  let hasPartner = false;
  let memorialParents = 0;
  let partnerParents = 0;
  for (const person of members) {
    const group = person.relationshipGroup ?? "other";
    if (group === "spouse") hasPartner = true;
    if (group === "parent" && person.parentSide === "partner") partnerParents += 1;
    if (group === "parent" && person.parentSide !== "partner") memorialParents += 1;
  }
  return hasPartner || memorialParents >= 1 || partnerParents >= 2;
}