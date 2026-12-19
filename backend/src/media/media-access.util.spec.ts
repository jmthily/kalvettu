import {
  isMediaAccessId,
  isMediaAccessRecord,
  mediaAccessId,
  memorialMediaIsPrivate,
  normalizeMediaEmail,
} from './media-access.util';

describe('media access helpers', () => {
  it('normalizes email and builds a stable access key', () => {
    expect(normalizeMediaEmail('  Family@Example.COM ')).toBe(
      'family@example.com',
    );
    expect(mediaAccessId('  Family@Example.COM ')).toBe(
      'access#family@example.com',
    );
  });

  it('detects access records stored beside gallery items', () => {
    expect(isMediaAccessId('access#a@b.c')).toBe(true);
    expect(isMediaAccessId('photo-1')).toBe(false);
    expect(
      isMediaAccessRecord({
        recordKind: 'media_access',
        mediaId: 'access#a@b.c',
      }),
    ).toBe(true);
    expect(isMediaAccessRecord({ mediaId: 'photo-1', fileKey: 'k' })).toBe(
      false,
    );
  });

  it('treats missing visibility as private', () => {
    expect(memorialMediaIsPrivate(undefined)).toBe(true);
    expect(memorialMediaIsPrivate('private')).toBe(true);
    expect(memorialMediaIsPrivate('public')).toBe(false);
  });
});
