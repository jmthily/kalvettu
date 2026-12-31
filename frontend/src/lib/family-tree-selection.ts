import { toggleHierarchySelection } from "@/lib/family-import-tree";
import {
  expandSelectionWithAncestors,
  repairFamilyTreeExportPeople,
} from "@/lib/family-tree-export-repair";
import type {
  FamilyMember,
  FamilyTreeExport,
  FamilyTreeExportPerson,
  Memorial,
} from "@/lib/types";

export { toggleHierarchySelection };

export function filterMembersForSelection(
  members: FamilyMember[],
  selectedIds: string[]
): FamilyMember[] {
  const selected = new Set(selectedIds);
  return members.filter((member) => selected.has(member.personId));
}

export function membersToExportPeople(
  members: FamilyMember[],
  selectedIds: Iterable<string>
): FamilyTreeExportPerson[] {
  const selected = new Set(selectedIds);
  return members
    .filter((member) => selected.has(member.personId))
    .map((member) => ({
      tempId: member.personId,
      fullName: member.fullName,
      relationshipLabel: member.relationship,
      relationshipGroup: member.relationshipGroup,
      parentSide: member.parentSide ?? undefined,
      parentRole: member.parentRole ?? undefined,
      parentTempId:
        member.parentPersonId && selected.has(member.parentPersonId)
          ? member.parentPersonId
          : null,
      spouseTempId:
        member.spousePersonId && selected.has(member.spousePersonId)
          ? member.spousePersonId
          : null,
      gender: member.gender ?? undefined,
      sortOrder: member.sortOrder ?? undefined,
      dateOfBirth: member.dateOfBirth ?? null,
      isLiving: member.isLiving,
      linkedMemorialId: member.linkedMemorialId ?? null,
      linkedMemorialSlug: member.linkedMemorialSlug ?? null,
    }));
}

export function buildSelectionFamilyTreeExport(
  memorial: Pick<
    Memorial,
    "memorialId" | "fullName" | "gender" | "siblingOrder"
  >,
  members: FamilyMember[],
  selectedIds: string[]
): FamilyTreeExport {
  const expandedIds = expandSelectionWithAncestors(members, selectedIds);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    sourceMemorial: {
      memorialId: memorial.memorialId,
      fullName: memorial.fullName,
      gender: memorial.gender ?? undefined,
      siblingOrder: memorial.siblingOrder ?? undefined,
    },
    people: repairFamilyTreeExportPeople(
      membersToExportPeople(members, expandedIds)
    ),
  };
}

export function memorialFilenameStem(
  memorial: Pick<Memorial, "fullName" | "memorialId">
): string {
  const slug =
    memorial.fullName
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || memorial.memorialId;
  return slug;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadSelectionJson(
  memorial: Pick<
    Memorial,
    "memorialId" | "fullName" | "gender" | "siblingOrder"
  >,
  members: FamilyMember[],
  selectedIds: string[],
  filenameStem?: string
): void {
  const stem = filenameStem ?? memorialFilenameStem(memorial);
  const tree = buildSelectionFamilyTreeExport(memorial, members, selectedIds);
  downloadJsonFile(`kalvettu-family-selection-${stem}.json`, tree);
}
