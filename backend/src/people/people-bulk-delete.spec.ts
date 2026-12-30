import { PeopleService } from './people.service';
import type { PersonRecord } from '../common/types';

function person(
  personId: string,
  extra: Partial<PersonRecord> = {},
): PersonRecord {
  return {
    profileId: 'mem-1',
    personId,
    fullName: personId,
    relationshipLabel: 'Relative',
    isLiving: true,
    inviteStatus: 'not_invited',
    canContribute: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  };
}

describe('PeopleService.deleteMany', () => {
  it('removes selected people and clears dangling parent and spouse links', async () => {
    const store = new Map<string, PersonRecord>([
      ['parent', person('parent', { fullName: 'Parent' })],
      [
        'child',
        person('child', {
          fullName: 'Child',
          parentPersonId: 'parent',
          spousePersonId: 'partner',
        }),
      ],
      ['partner', person('partner', { fullName: 'Partner' })],
      ['keep', person('keep', { fullName: 'Keep' })],
    ]);

    const db = {
      table: () => 'people',
      query: async () => [...store.values()],
      delete: async (_table: string, key: { personId: string }) => {
        store.delete(key.personId);
      },
      put: async (_table: string, item: PersonRecord) => {
        store.set(item.personId, item);
      },
    };

    const service = new PeopleService(db as never);
    const result = await service.deleteMany('mem-1', [
      'parent',
      'partner',
      'missing',
      'parent',
    ]);

    expect(result.deleted.map((row) => row.personId)).toEqual([
      'parent',
      'partner',
    ]);
    expect(result.missing).toEqual(['missing']);
    expect([...store.keys()].sort()).toEqual(['child', 'keep']);
    expect(store.get('child')?.parentPersonId).toBeUndefined();
    expect(store.get('child')?.spousePersonId).toBeUndefined();
  });
});
