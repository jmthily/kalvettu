/** Stable DynamoDB cache keys for saved English (must match source text hash). */

export function memorialBiographyScope(memorialId: string): string {
  return `memorial:${memorialId}:biography`;
}

export function memorialTamilNameScope(memorialId: string): string {
  return `memorial:${memorialId}:tamilName`;
}

export function tributeBodyScope(
  memorialId: string,
  tributeId: string
): string {
  return `tribute:${memorialId}:${tributeId}:body`;
}

export function eventDescriptionScope(
  memorialId: string,
  eventId: string
): string {
  return `event:${memorialId}:${eventId}:description`;
}