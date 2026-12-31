import { assignTreeTiers, inferTreeTier } from './family-tree-tiers';

const people = [
  {
    tempId: 'pa',
    relationshipGroup: 'parent' as const,
    parentSide: 'deceased' as const,
    parentTempId: null,
  },
  {
    tempId: 'sp',
    relationshipGroup: 'spouse' as const,
    parentTempId: null,
  },
  {
    tempId: 'sib',
    relationshipGroup: 'sibling' as const,
    parentSide: 'partner' as const,
    parentTempId: null,
  },
  {
    tempId: 'son',
    relationshipGroup: 'child' as const,
    parentTempId: null,
  },
  {
    tempId: 'grand',
    relationshipGroup: 'child' as const,
    parentTempId: 'son',
  },
  {
    tempId: 'nephew',
    relationshipGroup: 'child' as const,
    parentTempId: 'sib',
  },
];

describe('family tree tiers', () => {
  it('classifies standard rows', () => {
    expect(inferTreeTier(people[0], people)).toBe('parent_memorial');
    expect(inferTreeTier(people[1], people)).toBe('partner');
    expect(inferTreeTier(people[2], people)).toBe('sibling_partner');
    expect(inferTreeTier(people[3], people)).toBe('child_memorial');
    expect(inferTreeTier(people[4], people)).toBe('grandchild_memorial');
    expect(inferTreeTier(people[5], people)).toBe('child_sibling');
  });

  it('assigns treeTier on every row', () => {
    const rows = assignTreeTiers(
      people.map((person) => ({
        ...person,
        fullName: person.tempId,
        relationshipLabel: person.tempId,
      })),
    );
    expect(rows.find((row) => row.tempId === 'grand')?.treeTier).toBe(
      'grandchild_memorial',
    );
  });
});