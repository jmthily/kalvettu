import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TREE_MEMORIAL_ID,
  descendantBranchTreeIds,
  toggleHierarchySelection,
  toggleIncludedPerson,
} from "./family-import-tree";
import {
  buildSelectionFamilyTreeExport,
  filterMembersForSelection,
} from "./family-tree-selection";
import type { FamilyMember, FamilyImportPreviewPerson } from "./types";

function member(
  partial: Partial<FamilyMember> & Pick<FamilyMember, "personId" | "fullName">
): FamilyMember {
  return {
    memorialId: "m1",
    relationship: partial.relationship ?? "Child",
    relationshipGroup: partial.relationshipGroup ?? "child",
    parentPersonId: partial.parentPersonId ?? null,
    spousePersonId: partial.spousePersonId ?? null,
    isLiving: partial.isLiving ?? true,
    ...partial,
  };
}

describe("toggleHierarchySelection", () => {
  const members: FamilyMember[] = [
    member({
      personId: "p1",
      fullName: "Parent",
      relationshipGroup: "child",
    }),
    member({
      personId: "c1",
      fullName: "Child",
      parentPersonId: "p1",
    }),
    member({
      personId: "gc1",
      fullName: "Grandchild",
      parentPersonId: "c1",
    }),
    member({
      personId: "other",
      fullName: "Other branch",
      relationshipGroup: "sibling",
    }),
  ];

  it("adds person and descendants", () => {
    const next = toggleHierarchySelection(members, [], "p1");
    assert.deepEqual(new Set(next), new Set(["p1", "c1", "gc1"]));
  });

  it("removes person and descendants when toggled off", () => {
    const start = ["p1", "c1", "gc1", "other"];
    const next = toggleHierarchySelection(members, start, "p1");
    assert.deepEqual(next, ["other"]);
  });

  it("merges with existing selection", () => {
    const next = toggleHierarchySelection(members, ["other"], "c1");
    assert.deepEqual(new Set(next), new Set(["other", "c1", "gc1"]));
  });
});

describe("descendantBranchTreeIds memorial root", () => {
  it("includes memorial, partner, and children chain", () => {
    const members: FamilyMember[] = [
      member({
        personId: "wife",
        fullName: "Wife",
        relationshipGroup: "spouse",
      }),
      member({
        personId: "son",
        fullName: "Son",
        parentPersonId: "wife",
        relationshipGroup: "child",
      }),
    ];
    const branch = descendantBranchTreeIds(members, TREE_MEMORIAL_ID);
    assert.ok(branch.includes(TREE_MEMORIAL_ID));
    assert.ok(branch.includes("wife"));
    assert.ok(branch.includes("son"));
  });
});

describe("buildSelectionFamilyTreeExport", () => {
  it("drops parent links outside the selection", () => {
    const members: FamilyMember[] = [
      member({ personId: "p", fullName: "Parent" }),
      member({ personId: "c", fullName: "Child", parentPersonId: "p" }),
    ];
    const tree = buildSelectionFamilyTreeExport(
      {
        memorialId: "mem",
        fullName: "Memorial Name",
        gender: "male",
      },
      members,
      ["c"]
    );
    assert.equal(tree.people.length, 1);
    assert.equal(tree.people[0].tempId, "c");
    assert.equal(tree.people[0].parentTempId, null);
  });
});

describe("toggleIncludedPerson", () => {
  const people: FamilyImportPreviewPerson[] = [
    {
      tempId: "a",
      fullName: "A",
      relationshipLabel: "Son",
      relationshipGroup: "child",
    },
    {
      tempId: "b",
      fullName: "B",
      relationshipLabel: "Grandson",
      relationshipGroup: "child",
      parentTempId: "a",
    },
  ];

  it("uses temp ids for preview people", () => {
    const next = toggleIncludedPerson(people, [], "a");
    assert.deepEqual(new Set(next), new Set(["a", "b"]));
  });
});

describe("filterMembersForSelection", () => {
  it("keeps only selected rows", () => {
    const members: FamilyMember[] = [
      member({ personId: "x", fullName: "X" }),
      member({ personId: "y", fullName: "Y" }),
    ];
    const filtered = filterMembersForSelection(members, ["y"]);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].personId, "y");
  });
});