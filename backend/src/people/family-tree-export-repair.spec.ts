import {
  enrichParentLinksFromReference,
  inferRelationshipGroupFromLabel,
  repairFamilyTreeExportPeople,
} from './family-tree-export-repair';

describe('family tree export repair', () => {
  it('classifies grand labels as child', () => {
    expect(inferRelationshipGroupFromLabel('Grandniece', 'other')).toBe(
      'child',
    );
    expect(inferRelationshipGroupFromLabel('Grand Son', 'other')).toBe('child');
    expect(inferRelationshipGroupFromLabel('Spouse', 'other')).toBe('spouse');
  });

  it('clears spouse parentTempId pointing at partner', () => {
    const repaired = repairFamilyTreeExportPeople([
      {
        tempId: 'child',
        fullName: 'Muhunthan',
        relationshipLabel: 'Child',
        relationshipGroup: 'child',
        parentTempId: null,
      },
      {
        tempId: 'spouse',
        fullName: 'Sujanthini',
        relationshipLabel: 'Spouse',
        relationshipGroup: 'spouse',
        parentTempId: 'child',
        spouseTempId: 'child',
      },
    ]);
    expect(repaired.find((p) => p.tempId === 'spouse')?.parentTempId).toBeNull();
  });

  it('keeps nested descendants as child when stored as other with parentTempId', () => {
    const source = {
      memorialId: 'mem-father',
      slug: 'kandappar',
      fullName: 'Kandappar Thangavadivel',
      gender: 'male' as const,
    };
    const repaired = repairFamilyTreeExportPeople(
      [
        {
          tempId: 'son',
          fullName: 'Manoharan Kandappar',
          relationshipLabel: 'Son',
          relationshipGroup: 'child',
          parentTempId: null,
        },
        {
          tempId: 'grandson',
          fullName: 'Arun Manoharan',
          relationshipLabel: 'Grandson',
          relationshipGroup: 'other',
          parentTempId: 'son',
        },
      ],
      undefined,
      source,
    );
    expect(repaired.find((p) => p.tempId === 'grandson')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son',
    });
  });

  it('restores grandchild parent links from reference export by name', () => {
    const target = [
      {
        tempId: 'muh',
        fullName: 'Muhunthan',
        relationshipLabel: 'Child',
        relationshipGroup: 'child',
        parentTempId: null,
      },
      {
        tempId: 'aran',
        fullName: 'Aran',
        relationshipLabel: 'Child',
        relationshipGroup: 'child',
        parentTempId: 'muh',
      },
      {
        tempId: 'lea',
        fullName: 'Leia',
        relationshipLabel: 'Grandniece',
        relationshipGroup: 'other',
        parentTempId: null,
      },
    ];
    const reference = [
      {
        tempId: 'src-muh',
        fullName: 'Muhunthan',
        relationshipLabel: 'Son',
        relationshipGroup: 'child',
        parentTempId: null,
      },
      {
        tempId: 'src-lea',
        fullName: 'Leia',
        relationshipLabel: 'Granddaughter',
        relationshipGroup: 'child',
        parentTempId: 'src-aran',
      },
      {
        tempId: 'src-aran',
        fullName: 'Aran',
        relationshipLabel: 'Son',
        relationshipGroup: 'child',
        parentTempId: 'src-muh',
      },
    ];
    const enriched = enrichParentLinksFromReference(target, reference);
    expect(enriched.find((p) => p.tempId === 'lea')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'aran',
    });
  });
});