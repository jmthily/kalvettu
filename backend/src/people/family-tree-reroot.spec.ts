import { repairFamilyTreeExportPeople } from './family-tree-export-repair';
import {
  SOURCE_MEMORIAL_TEMP_ID,
  applyImportMappings,
  filterToDescendantBranch,
  normalizeFamilyTreeImportPeople,
  rerootFamilyTree,
  suggestRerootAnchor,
} from './family-tree-reroot';
import { familyNamesMatch } from './family-name-match';

const source = {
  memorialId: 'mem-father',
  slug: 'kandappar-thangavadivel',
  fullName: 'Kandappar Thangavadivel',
  tamilName: 'கந்தப்பர் தங்கவடிவேல்',
  gender: 'male' as const,
};

const people = [
  {
    tempId: 'wife',
    fullName: 'Vadivambikai Manoharan',
    relationshipLabel: 'Wife',
    relationshipGroup: 'spouse' as const,
    gender: 'female' as const,
    isLiving: false,
  },
  {
    tempId: 'son-a',
    fullName: 'Manoharan Kandappar',
    relationshipLabel: 'Son',
    relationshipGroup: 'child' as const,
    gender: 'male' as const,
    sortOrder: 1,
    isLiving: true,
  },
  {
    tempId: 'son-b',
    fullName: 'Kumar Kandappar',
    relationshipLabel: 'Son',
    relationshipGroup: 'child' as const,
    gender: 'male' as const,
    sortOrder: 2,
    isLiving: true,
  },
  {
    tempId: 'grandfather',
    fullName: 'Thangavadivel',
    relationshipLabel: 'Father',
    relationshipGroup: 'parent' as const,
    parentRole: 'father' as const,
    gender: 'male' as const,
    isLiving: false,
  },
  {
    tempId: 'grandson',
    fullName: 'Arun Manoharan',
    relationshipLabel: 'Grandson',
    relationshipGroup: 'child' as const,
    parentTempId: 'son-a',
    gender: 'male' as const,
    isLiving: true,
  },
  {
    tempId: 'daughter-in-law',
    fullName: 'Priya Manoharan',
    relationshipLabel: 'Daughter-in-law',
    relationshipGroup: 'spouse' as const,
    spouseTempId: 'son-a',
    gender: 'female' as const,
    isLiving: true,
  },
  {
    tempId: 'niece',
    fullName: 'Meena Kumar',
    relationshipLabel: 'Niece',
    relationshipGroup: 'child' as const,
    parentTempId: 'son-b',
    gender: 'female' as const,
    isLiving: true,
  },
];

describe('family name match', () => {
  it('matches Tamil and English memorial names', () => {
    expect(familyNamesMatch('கந்தப்பர் தங்கவடிவேல்', 'கந்தப்பர் தங்கவடிவேல்')).toBe(
      'exact',
    );
    expect(familyNamesMatch('Kandappar', 'Kandappar Thangavadivel')).toBe(
      'partial',
    );
  });
});

describe('family tree reroot', () => {
  it('suggests the son when importing a father memorial onto the son', () => {
    expect(
      suggestRerootAnchor(source, people, { fullName: 'Manoharan Kandappar' }),
    ).toBe('son-a');
  });

  it('keeps relationships when the source memorial is the same person', () => {
    expect(
      suggestRerootAnchor(source, people, {
        fullName: 'Kandappar Thangavadivel',
      }),
    ).toBe(SOURCE_MEMORIAL_TEMP_ID);
    expect(
      rerootFamilyTree(source, people, SOURCE_MEMORIAL_TEMP_ID).map(
        (person) => person.relationshipGroup,
      ),
    ).toEqual(['spouse', 'child', 'child', 'parent', 'child', 'spouse', 'child']);
  });

  it('turns a father tree into parents and siblings for the son', () => {
    const remapped = rerootFamilyTree(source, people, 'son-a');
    const byId = Object.fromEntries(remapped.map((person) => [person.tempId, person]));

    expect(byId[SOURCE_MEMORIAL_TEMP_ID]).toMatchObject({
      fullName: 'Kandappar Thangavadivel',
      relationshipGroup: 'parent',
      relationshipLabel: 'Father',
      linkedMemorialSlug: 'kandappar-thangavadivel',
      isLiving: false,
    });
    expect(byId.wife).toMatchObject({
      relationshipGroup: 'parent',
      relationshipLabel: 'Mother',
    });
    expect(byId['son-b']).toMatchObject({
      relationshipGroup: 'sibling',
      relationshipLabel: 'Brother',
    });
    expect(byId.grandfather).toMatchObject({
      relationshipGroup: 'other',
      relationshipLabel: 'Grandfather',
    });
    expect(byId['son-a']).toBeUndefined();
    expect(byId.grandson).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: null,
    });
    expect(byId['daughter-in-law']).toMatchObject({
      relationshipGroup: 'spouse',
    });
    expect(byId.niece).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-b',
      relationshipLabel: 'Niece',
    });
  });

  it('gives a partner sibling the same parents as the partner', () => {
    const withPartnerSibling = [
      ...people,
      {
        tempId: 'partner-sister',
        fullName: 'Vadivambikai',
        relationshipLabel: 'Sister-in-law',
        relationshipGroup: 'sibling' as const,
        parentSide: 'partner' as const,
        gender: 'female' as const,
        isLiving: false,
      },
      {
        tempId: 'partner-father',
        fullName: 'Chelliah',
        relationshipLabel: 'Father',
        relationshipGroup: 'parent' as const,
        parentSide: 'partner' as const,
        parentRole: 'father' as const,
        gender: 'male' as const,
        isLiving: false,
      },
    ];
    const remapped = rerootFamilyTree(source, withPartnerSibling, 'partner-sister');
    expect(remapped.find((person) => person.tempId === 'partner-father')).toMatchObject({
      relationshipGroup: 'parent',
      parentSide: 'deceased',
    });
    expect(remapped.find((person) => person.tempId === 'wife')).toMatchObject({
      relationshipGroup: 'sibling',
    });
  });

  it('keeps every partner sibling, and their children, when rerooting to one of those siblings', () => {
    const withPartnerFamily = [
      ...people,
      {
        tempId: 'partner-sister',
        fullName: 'Vadivambikai',
        relationshipLabel: 'Sister-in-law',
        relationshipGroup: 'sibling' as const,
        parentSide: 'partner' as const,
        gender: 'female' as const,
        isLiving: false,
      },
      {
        tempId: 'partner-brother',
        fullName: 'Gunanayagam',
        relationshipLabel: 'Brother-in-law',
        relationshipGroup: 'sibling' as const,
        parentSide: 'partner' as const,
        gender: 'male' as const,
        isLiving: false,
      },
      {
        tempId: 'partner-father',
        fullName: 'Chelliah',
        relationshipLabel: 'Father',
        relationshipGroup: 'parent' as const,
        parentSide: 'partner' as const,
        parentRole: 'father' as const,
        gender: 'male' as const,
        isLiving: false,
      },
      {
        tempId: 'partner-nephew',
        fullName: 'Muhunthan',
        relationshipLabel: 'Nephew',
        relationshipGroup: 'child' as const,
        parentTempId: 'partner-sister',
        gender: 'male' as const,
        isLiving: true,
      },
      {
        tempId: 'partner-grandnephew',
        fullName: 'Aran',
        relationshipLabel: 'Grandnephew',
        relationshipGroup: 'child' as const,
        parentTempId: 'partner-nephew',
        gender: 'male' as const,
        isLiving: true,
      },
      {
        tempId: 'brother-child',
        fullName: 'Selvakumaran',
        relationshipLabel: 'Nephew',
        relationshipGroup: 'child' as const,
        parentTempId: 'partner-brother',
        gender: 'male' as const,
        isLiving: true,
      },
    ];
    const remapped = rerootFamilyTree(
      source,
      withPartnerFamily,
      'partner-sister',
    );
    expect(
      remapped
        .filter((person) => person.relationshipGroup === 'sibling')
        .map((person) => person.tempId)
        .sort(),
    ).toEqual(['partner-brother', 'wife'].sort());
    expect(remapped.find((person) => person.tempId === 'partner-nephew')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: null,
    });
    expect(
      remapped.find((person) => person.tempId === 'partner-grandnephew'),
    ).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'partner-nephew',
    });
    expect(remapped.find((person) => person.tempId === 'brother-child')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'partner-brother',
    });
  });

  it('keeps the partner’s parents and siblings on the partner side', () => {
    const remapped = rerootFamilyTree(source, people, 'wife');
    expect(remapped.find((person) => person.tempId === SOURCE_MEMORIAL_TEMP_ID)).toMatchObject({
      relationshipGroup: 'spouse',
    });
    expect(remapped.find((person) => person.tempId === 'grandfather')).toMatchObject({
      relationshipGroup: 'parent',
      parentSide: 'partner',
    });
    expect(remapped.find((person) => person.tempId === 'son-a')).toMatchObject({
      relationshipGroup: 'child',
    });
    expect(remapped.find((person) => person.tempId === 'niece')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-b',
    });
  });

  it('keeps grandchildren linked under their parent child', () => {
    const remapped = rerootFamilyTree(source, people, SOURCE_MEMORIAL_TEMP_ID);
    const grandson = remapped.find((person) => person.tempId === 'grandson');
    expect(grandson).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-a',
    });
  });

  it('keeps grandnieces under their parent when rerooting to the spouse', () => {
    const remapped = rerootFamilyTree(source, people, 'wife');
    expect(remapped.find((person) => person.tempId === 'niece')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-b',
    });
  });

  it('keeps great-grandchildren linked when stored as other with parentTempId', () => {
    const withGreatGrandchild = [
      ...people,
      {
        tempId: 'ggc',
        fullName: 'Kavi Arun',
        relationshipLabel: 'Great-grandson',
        relationshipGroup: 'other' as const,
        parentTempId: 'grandson',
        gender: 'male' as const,
        isLiving: true,
      },
    ];
    const repaired = repairFamilyTreeExportPeople(
      withGreatGrandchild,
      undefined,
      source,
    );
    const remapped = rerootFamilyTree(source, repaired, 'wife');
    expect(remapped.find((person) => person.tempId === 'grandson')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-a',
    });
    expect(remapped.find((person) => person.tempId === 'ggc')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'grandson',
    });
  });

  it('links grandchildren under a sibling when that sibling is the memorial person', () => {
    const remapped = rerootFamilyTree(source, people, 'son-b');
    expect(remapped.find((person) => person.tempId === 'son-a')).toMatchObject({
      relationshipGroup: 'sibling',
    });
    expect(remapped.find((person) => person.tempId === 'grandson')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-a',
    });
    expect(
      remapped.find((person) => person.tempId === 'daughter-in-law'),
    ).toMatchObject({
      relationshipGroup: 'spouse',
      spouseTempId: 'son-a',
    });
  });

  it('keeps only confirmed people and applies edited relationships', () => {
    const remapped = rerootFamilyTree(source, people, 'son-a');
    const confirmed = applyImportMappings(remapped, [
      {
        tempId: SOURCE_MEMORIAL_TEMP_ID,
        include: true,
        relationshipGroup: 'parent',
        relationshipLabel: 'Appa',
      },
      {
        tempId: 'wife',
        include: true,
        relationshipGroup: 'parent',
        relationshipLabel: 'Amma',
      },
      { tempId: 'son-b', include: false },
      { tempId: 'grandson', include: false },
      { tempId: 'daughter-in-law', include: false },
      { tempId: 'niece', include: false },
      {
        tempId: 'grandfather',
        include: true,
        relationshipGroup: 'other',
        relationshipLabel: 'Grandfather',
      },
    ]);

    expect(confirmed.map((person) => person.tempId).sort()).toEqual(
      [SOURCE_MEMORIAL_TEMP_ID, 'grandfather', 'wife'].sort(),
    );
    expect(
      confirmed.find((person) => person.tempId === SOURCE_MEMORIAL_TEMP_ID),
    ).toMatchObject({
      relationshipGroup: 'parent',
      relationshipLabel: 'Appa',
    });
    expect(confirmed.find((person) => person.tempId === 'son-b')).toBeUndefined();
  });

  it('imports only the chosen person and their descendant branch', () => {
    const remapped = rerootFamilyTree(source, people, 'son-a');
    const branch = filterToDescendantBranch(
      remapped,
      source,
      people,
      'son-a',
      'son-a',
    );
    expect(branch.map((person) => person.tempId).sort()).toEqual(
      ['daughter-in-law', 'grandson'].sort(),
    );
    expect(branch.find((person) => person.tempId === 'wife')).toBeUndefined();
    expect(branch.find((person) => person.tempId === 'son-b')).toBeUndefined();
    expect(
      branch.find((person) => person.tempId === SOURCE_MEMORIAL_TEMP_ID),
    ).toBeUndefined();
  });

  it('keeps a sibling branch head when importing that sibling and descendants', () => {
    const remapped = rerootFamilyTree(source, people, 'son-a');
    const branch = filterToDescendantBranch(
      remapped,
      source,
      people,
      'son-b',
      'son-a',
    );
    expect(branch.map((person) => person.tempId).sort()).toEqual(
      ['niece', 'son-b'].sort(),
    );
  });

  it('normalizes nested imports so grandchildren keep parentTempId', () => {
    const remapped = rerootFamilyTree(source, people, 'wife');
    const imported = applyImportMappings(
      remapped,
      remapped.map((person) => ({ tempId: person.tempId, include: true })),
    );
    expect(imported.find((person) => person.tempId === 'son-a')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: null,
    });
    expect(imported.find((person) => person.tempId === 'grandson')).toMatchObject({
      relationshipGroup: 'child',
      parentTempId: 'son-a',
    });
  });

  it('keeps parents, siblings, and siblings’ children when the full remapped tree is imported', () => {
    const remapped = rerootFamilyTree(source, people, 'son-a');
    expect(remapped.map((person) => person.tempId).sort()).toEqual(
      [
        SOURCE_MEMORIAL_TEMP_ID,
        'daughter-in-law',
        'grandfather',
        'grandson',
        'niece',
        'son-b',
        'wife',
      ].sort(),
    );
    const included = applyImportMappings(
      remapped,
      remapped.map((person) => ({
        tempId: person.tempId,
        include: ['wife', SOURCE_MEMORIAL_TEMP_ID, 'son-b', 'niece'].includes(
          person.tempId,
        ),
      })),
    );
    expect(included.map((person) => person.tempId).sort()).toEqual(
      [SOURCE_MEMORIAL_TEMP_ID, 'niece', 'son-b', 'wife'].sort(),
    );
    expect(included.find((person) => person.tempId === 'niece')).toMatchObject({
      parentTempId: 'son-b',
    });
  });

  it('keeps parentTempId on source-memorial children when importing a branch', () => {
    const normalized = normalizeFamilyTreeImportPeople(
      [
        {
          tempId: SOURCE_MEMORIAL_TEMP_ID,
          fullName: 'Kandappar Thangavadivel',
          relationshipLabel: 'Brother',
          relationshipGroup: 'sibling',
          isLiving: false,
        },
        {
          tempId: 'daughter',
          fullName: 'Janaki',
          relationshipLabel: 'Daughter',
          relationshipGroup: 'child',
          parentTempId: SOURCE_MEMORIAL_TEMP_ID,
          isLiving: true,
        },
      ],
      'kamalambikai',
    );
    expect(
      normalized.find((person) => person.tempId === 'daughter'),
    ).toMatchObject({
      parentTempId: SOURCE_MEMORIAL_TEMP_ID,
    });
  });
});
