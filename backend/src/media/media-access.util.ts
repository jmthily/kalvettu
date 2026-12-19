import type { MediaAccessRecord } from '../common/types';

export const MEDIA_ACCESS_PREFIX = 'access#';

export function normalizeMediaEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function mediaAccessId(email: string): string {
  return `${MEDIA_ACCESS_PREFIX}${normalizeMediaEmail(email)}`;
}

export function isMediaAccessId(mediaId: string | undefined): boolean {
  return Boolean(mediaId?.startsWith(MEDIA_ACCESS_PREFIX));
}

export function isMediaAccessRecord(
  item: unknown,
): item is MediaAccessRecord {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Partial<MediaAccessRecord>;
  return rec.recordKind === 'media_access' || isMediaAccessId(rec.mediaId);
}

export function memorialMediaIsPrivate(
  visibility: 'private' | 'public' | undefined,
): boolean {
  return visibility !== 'public';
}
