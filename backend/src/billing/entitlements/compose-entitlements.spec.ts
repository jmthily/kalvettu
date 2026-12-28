import { PRODUCT_CATALOGUE_V2 } from '../catalogue/product-catalogue.v2';
import {
  composeEntitlements,
  type ActivePurchase,
} from './compose-entitlements';
import type { ProfileRecord } from '../../common/types';

const catalogue = PRODUCT_CATALOGUE_V2;

function baseProfile(overrides: Partial<ProfileRecord> = {}): ProfileRecord {
  return {
    profileId: 'm1',
    slug: 'test',
    fullName: 'Test Person',
    createdAt: '2024-01-01T00:00:00.000Z',
    plan: 'free',
    ...overrides,
  } as ProfileRecord;
}

describe('composeEntitlements', () => {
  it('Free memorial: tributes allowed, gallery/AV/book denied', () => {
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: 'free' }),
      catalogue,
      purchases: [],
    });
    expect(ent.planId).toBe('free');
    expect(ent.features).toContain('tributesWrite');
    expect(ent.features).toContain('basicDeathNotice');
    expect(ent.features).not.toContain('deathNotice');
    expect(ent.features).not.toContain('photoGallery');
    expect(ent.features).not.toContain('tributeAudioVideo');
    expect(ent.features).not.toContain('kalvettuBook');
    expect(ent.limits.galleryPhotos).toBe(0);
  });

  it('Gallery + book standalones compose independently', () => {
    const purchases: ActivePurchase[] = [
      {
        purchaseId: 'p1',
        productId: 'standalone_gallery_500mb',
        kind: 'standalone',
        billingModel: 'STORAGE_ADDON',
        catalogueVersion: 'v2',
        features: ['photoGallery'],
        limitDelta: { storageBytes: 500 * 1024 * 1024, galleryPhotos: 200 },
        status: 'active',
        activatedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2027-01-01T00:00:00.000Z',
        source: 'purchase',
      },
      {
        purchaseId: 'p2',
        productId: 'standalone_book_designer',
        kind: 'standalone',
        billingModel: 'ONE_TIME_SERVICE',
        catalogueVersion: 'v2',
        features: ['kalvettuBook', 'bookPrint'],
        status: 'active',
        activatedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2027-01-01T00:00:00.000Z',
        source: 'purchase',
      },
    ];
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: 'free' }),
      catalogue,
      purchases,
      nowMs: Date.parse('2026-06-01T00:00:00.000Z'),
    });
    expect(ent.features).toContain('photoGallery');
    expect(ent.features).toContain('kalvettuBook');
    expect(ent.activeAddOns).toHaveLength(2);
  });

  it('Expired gallery does not revoke active book standalone', () => {
    const purchases: ActivePurchase[] = [
      {
        purchaseId: 'p1',
        productId: 'standalone_gallery_500mb',
        kind: 'standalone',
        billingModel: 'STORAGE_ADDON',
        catalogueVersion: 'v2',
        features: ['photoGallery'],
        status: 'active',
        activatedAt: '2025-01-01T00:00:00.000Z',
        expiresAt: '2025-06-01T00:00:00.000Z',
        source: 'purchase',
      },
      {
        purchaseId: 'p2',
        productId: 'standalone_book_designer',
        kind: 'standalone',
        billingModel: 'ONE_TIME_SERVICE',
        catalogueVersion: 'v2',
        features: ['kalvettuBook'],
        status: 'active',
        activatedAt: '2025-01-01T00:00:00.000Z',
        expiresAt: '2027-01-01T00:00:00.000Z',
        source: 'purchase',
      },
    ];
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: 'free' }),
      catalogue,
      purchases,
      nowMs: Date.parse('2026-01-01T00:00:00.000Z'),
    });
    expect(ent.features).not.toContain('photoGallery');
    expect(ent.features).toContain('kalvettuBook');
  });

  it('Complimentary Family package grants Family features', () => {
    const family = catalogue.products.find((p) => p.packageId === 'family')!;
    const purchases: ActivePurchase[] = [
      {
        purchaseId: 'g1',
        productId: family.productId,
        kind: 'package',
        packageId: 'family',
        billingModel: 'COMPLIMENTARY',
        catalogueVersion: 'v2',
        features: [...family.features],
        limits: { ...family.limits! },
        status: 'active',
        activatedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2036-01-01T00:00:00.000Z',
        source: 'complimentary',
      },
    ];
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: 'free' }),
      catalogue,
      purchases,
    });
    expect(ent.planId).toBe('family');
    expect(ent.features).toContain('venueSignIn');
    expect(ent.features).toContain('photoGallery');
    expect(ent.features).toContain('deathNotice');
    expect(ent.limits.storageBytes).toBe(family.limits!.storageBytes);
  });

  it('Existing Family purchase gains newly added package features', () => {
    const family = catalogue.products.find((p) => p.packageId === 'family')!;
    const purchases: ActivePurchase[] = [
      {
        purchaseId: 'old-family',
        productId: family.productId,
        kind: 'package',
        packageId: 'family',
        billingModel: 'ONE_TIME_FIXED_TERM',
        catalogueVersion: 'v2',
        features: family.features.filter((f) => f !== 'deathNotice'),
        limits: { ...family.limits! },
        status: 'active',
        activatedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2036-01-01T00:00:00.000Z',
        source: 'purchase',
      },
    ];
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: 'family' }),
      catalogue,
      purchases,
    });
    expect(ent.features).toContain('deathNotice');
    expect(ent.features).not.toContain('kalvettuBook');
  });

  it('Additional family tree members add to the package cap', () => {
    const family = catalogue.products.find((p) => p.packageId === 'family')!;
    const tree = catalogue.products.find(
      (p) => p.productId === 'standalone_family_tree_250',
    )!;
    const purchases: ActivePurchase[] = [
      {
        purchaseId: 'fam',
        productId: family.productId,
        kind: 'package',
        packageId: 'family',
        billingModel: 'ONE_TIME_FIXED_TERM',
        catalogueVersion: 'v2',
        features: [...family.features],
        limits: { ...family.limits! },
        status: 'active',
        activatedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2036-01-01T00:00:00.000Z',
        source: 'purchase',
      },
      {
        purchaseId: 'tree',
        productId: tree.productId,
        kind: 'standalone',
        billingModel: 'ONE_TIME_SERVICE',
        catalogueVersion: 'v2',
        features: [],
        limitDelta: { familyTreeMembers: 250 },
        status: 'active',
        activatedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2036-01-01T00:00:00.000Z',
        source: 'purchase',
      },
    ];
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: 'family' }),
      catalogue,
      purchases,
    });
    expect(ent.limits.familyTreeMembers).toBe(500);
  });

  it('Unpaid Stripe Kalvettu stays on Remembrance features', () => {
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({
        plan: 'kalvettu',
        planStatus: 'pending_payment',
        paymentMethod: 'stripe',
      }),
      catalogue,
      purchases: [],
    });
    expect(ent.planId).toBe('free');
    expect(ent.features).not.toContain('kalvettuBook');
    expect(ent.features).not.toContain('photoGallery');
    expect(ent.features).not.toContain('funeralVideos');
  });

  it('Unpaid Family stays on Remembrance features', () => {
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({
        plan: 'family',
        planStatus: 'pending_payment',
        paymentMethod: 'card_manual',
      }),
      catalogue,
      purchases: [],
    });
    expect(ent.planId).toBe('free');
    expect(ent.features).not.toContain('photoGallery');
    expect(ent.features).not.toContain('events');
    expect(ent.features).not.toContain('deathNotice');
  });

  it('Existing memorial without plan is grandfathered Kalvettu', () => {
    const ent = composeEntitlements({
      memorialId: 'm1',
      profile: baseProfile({ plan: undefined }),
      catalogue,
      purchases: [],
    });
    expect(ent.planId).toBe('kalvettu');
    expect(ent.grandfathered).toBe(true);
    expect(ent.features).toContain('kalvettuBook');
  });
});
