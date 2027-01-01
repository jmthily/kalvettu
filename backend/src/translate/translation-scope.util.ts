/** Memorial id embedded in stable translation scope keys (must match frontend). */
export function memorialIdFromTranslationScope(scope: string): string | null {
  const parts = scope.trim().split(':');
  if (parts.length < 2) return null;
  if (parts[0] === 'memorial') return parts[1] || null;
  if (parts[0] === 'tribute' || parts[0] === 'event') return parts[1] || null;
  return null;
}