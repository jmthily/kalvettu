import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SOURCE_MEMORIAL_TEMP_ID } from "./family-import-tree";
import { buildFamilyTreeLayout } from "./family-tree-builder";
import type { FamilyMember, Memorial } from "./types";

const memorial = {
  memorialId: "mem-1",
  slug: "kandappar",
  fullName: "Kandappar Thangavadivel",
  plan: "free",
  privacyLevel: "private",
  createdAt: "",
  updatedAt: "",
} satisfies Memorial;

function member(
  partial: Partial<FamilyMember> & Pick<FamilyMember, "personId" | "fullName">
): FamilyMember {
  return {
    memorialId: "mem-1",
    relationship: partial.relationship ?? "Child",
    relationshipGroup: partial.relationshipGroup ?? "child",
    isLiving: partial.isLiving ?? true,
    ...partial,
  };
}

describe("buildFamilyTreeLayout memorial children", () => {
  it("places children linked to the spouse under the memorial couple tier", () => {
    const wife = member({
      personId: "wife",
      fullName: "Yogambikai",
      relationshipGroup: "spouse",
      relationship: "Wife",
    });
    const daughter = member({
      personId: "d1",
      fullName: "Janaki",
      relationshipGroup: "child",
      parentPersonId: "wife",
    });
    const grandson = member({
      personId: "g1",
      fullName: "Sharvitha",
      relationshipGroup: "child",
      parentPersonId: "d1",
    });
    const layout = buildFamilyTreeLayout(memorial, [wife, daughter, grandson]);

    assert.equal(layout.children.length, 1);
    assert.equal(layout.children[0].person.id, "d1");
    assert.equal(layout.children[0].children.length, 1);
    assert.equal(layout.children[0].children[0].person.id, "g1");
    assert.equal(layout.others.length, 0);
  });

  it("keeps sibling descendants in the sibling mini-tree, not the memorial row", () => {
    const wife = member({
      personId: "wife",
      fullName: "Yogambikai",
      relationshipGroup: "spouse",
      relationship: "Wife",
    });
    const sibling = member({
      personId: "sis",
      fullName: "Kamalambikai",
      relationshipGroup: "sibling",
      relationship: "Sister",
    });
    const nephew = member({
      personId: "n1",
      fullName: "Sivananthan",
      relationshipGroup: "child",
      parentPersonId: "sis",
      relationship: "Grandnephew",
    });
    const layout = buildFamilyTreeLayout(memorial, [wife, sibling, nephew]);

    assert.equal(layout.children.length, 0);
    assert.equal(layout.memorialSiblings.length, 1);
    assert.equal(layout.memorialSiblings[0].node.children.length, 1);
    assert.equal(layout.memorialSiblings[0].node.children[0].person.id, "n1");
  });

  it("nests imported source-memorial descendants under a sibling branch, not the main row", () => {
    const target = {
      ...memorial,
      fullName: "Yogambikai Thangavadivel",
      memorialId: "target-mem",
    };
    const sourceMemorial = member({
      personId: SOURCE_MEMORIAL_TEMP_ID,
      fullName: "Kandappar Thangavadivel",
      relationshipGroup: "sibling",
      relationship: "Brother",
      linkedMemorialSlug: "kandappar-thangavadivel",
    });
    const daughter = member({
      personId: "d1",
      fullName: "Janaki",
      relationshipGroup: "child",
      parentPersonId: SOURCE_MEMORIAL_TEMP_ID,
    });
    const layout = buildFamilyTreeLayout(target, [sourceMemorial, daughter]);

    assert.equal(layout.children.length, 0);
    assert.equal(layout.memorialSiblings.length, 1);
    assert.equal(layout.memorialSiblings[0].node.person.id, SOURCE_MEMORIAL_TEMP_ID);
    assert.equal(layout.memorialSiblings[0].node.children.length, 1);
    assert.equal(layout.memorialSiblings[0].node.children[0].person.id, "d1");
  });
});