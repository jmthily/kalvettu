import type { FamilyEditScope, PersonRecord } from '../common/types';

/** Resolve which person ids a scoped family editor may update. */
export function resolveEditablePersonIds(
  people: PersonRecord[],
  scope: FamilyEditScope,
): Set<string> {
  const ids = new Set<string>();
  const root = people.find((p) => p.personId === scope.rootPersonId);
  if (!root) return ids;

  ids.add(root.personId);

  if (scope.include === 'person_and_children') {
    for (const person of people) {
      if (person.parentPersonId === root.personId) {
        ids.add(person.personId);
      }
    }
  }

  return ids;
}

export function canEditPerson(
  people: PersonRecord[],
  scope: FamilyEditScope | undefined,
  personId: string,
): boolean {
  if (!scope) return false;
  return resolveEditablePersonIds(people, scope).has(personId);
}
