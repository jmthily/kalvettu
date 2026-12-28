import { ForbiddenException } from '@nestjs/common';
import { PRODUCT_CATALOGUE_V2 } from '../catalogue/product-catalogue.v2';
import { composeEntitlements } from './compose-entitlements';
import type { ProfileRecord } from '../../common/types';
import {
  assertExtraAdminAllowed,
  assertFamilyTreeCapacity,
  assertGalleryUploadAllowed,
  assertTributeContentAllowed,
  assertTributeUploadAllowed,
  assertMemorialUpdateFeatures,
  redactMemorialForFeatures,
} from './feature-access';

function remembranceEnt() {
  return composeEntitlements({
    memorialId: 'm1',
    profile: {
      profileId: 'm1',
      slug: 'test',
      fullName: 'Test',
      createdAt: '2026-01-01T00:00:00.000Z',
      plan: 'free',
    } as ProfileRecord,
    catalogue: PRODUCT_CATALOGUE_V2,
    purchases: [],
  });
}

function familyEnt() {
  return composeEntitlements({
    memorialId: 'm3',
    profile: {
      profileId: 'm3',
      slug: 'family',
      fullName: 'Family',
      createdAt: '2026-01-01T00:00:00.000Z',
      plan: 'family',
    } as ProfileRecord,
    catalogue: PRODUCT_CATALOGUE_V2,
    purchases: [],
  });
}

function kalvettuEnt() {
  return composeEntitlements({
    memorialId: 'm2',
    profile: {
      profileId: 'm2',
      slug: 'paid',
      fullName: 'Paid',
      createdAt: '2026-01-01T00:00:00.000Z',
      plan: 'kalvettu',
    } as ProfileRecord,
    catalogue: PRODUCT_CATALOGUE_V2,
    purchases: [],
  });
}

describe('feature-access Remembrance gates', () => {
  it('allows written tributes and rejects images / recordings', () => {
    const ent = remembranceEnt();
    expect(ent.planId).toBe('free');
    expect(() =>
      assertTributeContentAllowed(ent, '<p>We remember you.</p>'),
    ).not.toThrow();
    expect(() =>
      assertTributeContentAllowed(ent, '<p><img src="x" /></p>'),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertTributeContentAllowed(ent, '<p><audio src="x"></audio></p>'),
    ).toThrow(ForbiddenException);
    expect(() => assertTributeUploadAllowed(ent, 'photo')).toThrow(
      ForbiddenException,
    );
    expect(() => assertTributeUploadAllowed(ent, 'audio')).toThrow(
      ForbiddenException,
    );
  });

  it('rejects gallery uploads, extra tree members, and extra admins', () => {
    const ent = remembranceEnt();
    expect(() => assertGalleryUploadAllowed(ent, 'photo', 0)).toThrow(
      ForbiddenException,
    );
    expect(() => assertFamilyTreeCapacity(ent, 10, 1)).toThrow(
      ForbiddenException,
    );
    expect(() => assertFamilyTreeCapacity(ent, 9, 1)).not.toThrow();
    expect(() => assertExtraAdminAllowed(ent)).toThrow(ForbiddenException);
  });

  it('allows Kalvettu gallery, AV, tree, and extra admins', () => {
    const ent = kalvettuEnt();
    expect(() =>
      assertTributeContentAllowed(
        ent,
        '<p><img src="x" /><audio src="y"></audio></p>',
      ),
    ).not.toThrow();
    expect(() => assertGalleryUploadAllowed(ent, 'photo', 0)).not.toThrow();
    expect(() => assertFamilyTreeCapacity(ent, 10, 1)).not.toThrow();
    expect(() => assertExtraAdminAllowed(ent)).not.toThrow();
  });

  it('lets Remembrance save a basic death notice and section order', () => {
    const ent = remembranceEnt();
    expect(() =>
      assertMemorialUpdateFeatures(ent, {
        bookSectionOrder: ['biography'],
        bookConfig: {
          sectionExpanded: { biography: true },
          deathNotice: {
            enabled: true,
            headingEnglish: 'Death Notice',
            body: 'We remember you.',
          },
        },
      }),
    ).not.toThrow();
  });

  it('rejects premium death notice fields and designer writes on Remembrance', () => {
    const ent = remembranceEnt();
    expect(() =>
      assertMemorialUpdateFeatures(ent, {
        bookConfig: {
          deathNotice: {
            enabled: true,
            headingEnglish: 'Death Notice',
            mediaOutlet: 'Virakesari',
          },
        },
      }),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertMemorialUpdateFeatures(ent, {
        bookConfig: { frontCover: { title: 'Kalvettu' } },
      }),
    ).toThrow(ForbiddenException);
  });

  it('rejects Kalvettu-only writes on Family', () => {
    const ent = familyEnt();
    expect(ent.features).not.toContain('kalvettuBook');
    expect(ent.features).not.toContain('funeralVideos');
    expect(ent.features).not.toContain('bookPrint');
    expect(() =>
      assertMemorialUpdateFeatures(ent, {
        bookConfig: { frontCover: { title: 'Kalvettu' } },
      }),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertMemorialUpdateFeatures(ent, {
        bookConfig: {
          funeralVideos: [
            { id: 'v1', title: 'Service', url: 'https://youtu.be/x' },
          ],
        },
      }),
    ).toThrow(ForbiddenException);
  });

  it('lets Family save a premium death notice', () => {
    const ent = familyEnt();
    expect(ent.features).toContain('deathNotice');
    expect(() =>
      assertMemorialUpdateFeatures(ent, {
        bookConfig: {
          deathNotice: {
            enabled: true,
            headingEnglish: 'Death Notice',
            mediaOutlet: 'Virakesari',
            imageMediaIds: ['img-1'],
          },
        },
      }),
    ).not.toThrow();
  });

  it('hides funeral videos and portrait decor when the package lacks them', () => {
    const free = remembranceEnt();
    const redacted = redactMemorialForFeatures(
      {
        portraitFrameStyle: 'ornate',
        bookConfig: {
          funeralVideos: [{ id: 'v1', url: 'https://youtu.be/x' }],
          deathNotice: {
            enabled: true,
            headingEnglish: 'Death Notice',
            mediaOutlet: 'Virakesari',
          },
        },
      },
      free.features,
    );
    expect(redacted.portraitFrameStyle).toBeUndefined();
    expect(
      (redacted.bookConfig as { funeralVideos?: unknown }).funeralVideos,
    ).toBeUndefined();
    expect(
      (
        (redacted.bookConfig as { deathNotice?: { mediaOutlet?: string } })
          .deathNotice ?? {}
      ).mediaOutlet,
    ).toBeUndefined();
  });
});
