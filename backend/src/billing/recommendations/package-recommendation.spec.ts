import { PRODUCT_CATALOGUE_V2 } from '../catalogue/product-catalogue.v2';
import {
  packageCoversStandalone,
  recommendPackageForStandalones,
} from './package-recommendation';

const catalogue = PRODUCT_CATALOGUE_V2;

const USER_EXAMPLE_IDS = [
  'standalone_death_notice',
  'standalone_venue_qr',
  'standalone_event_rsvp',
  'standalone_gallery_500mb',
  'standalone_av_storage_500mb',
];

describe('recommendPackageForStandalones', () => {
  it('ignores coming-soon standalones and does not recommend a package', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_event_rsvp',
    ]);
    expect(result.ignoredProductIds).toEqual(['standalone_event_rsvp']);
    expect(result.standaloneTotalMinor).toBe(0);
    expect(result.recommendation).toBeNull();
  });

  it('ignores a coming-soon basket that would otherwise cost less than Family', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_venue_qr',
      'standalone_event_rsvp',
      'standalone_gallery_500mb',
      'standalone_av_storage_500mb',
    ]);
    expect(result.standaloneTotalMinor).toBe(0);
    expect(result.recommendation).toBeNull();
  });

  it('does not recommend Family from the coming-soon example basket', () => {
    const result = recommendPackageForStandalones(catalogue, USER_EXAMPLE_IDS);
    expect(result.ignoredProductIds).toEqual(USER_EXAMPLE_IDS);
    expect(result.standaloneTotalMinor).toBe(0);
    expect(result.recommendation).toBeNull();
  });

  it('lets Family cover a 31st-day invitation because events are included', () => {
    const family = catalogue.products.find((p) => p.productId === 'pkg_family')!;
    const invite = catalogue.products.find(
      (p) => p.productId === 'standalone_day31_invitation',
    )!;
    expect(packageCoversStandalone(family, invite)).toBe(true);
  });

  it('lets Family cover a premium death notice', () => {
    const family = catalogue.products.find((p) => p.productId === 'pkg_family')!;
    const death = catalogue.products.find(
      (p) => p.productId === 'standalone_death_notice',
    )!;
    expect(packageCoversStandalone(family, death)).toBe(true);
  });

  it('does not recommend Kalvettu from coming-soon standalones', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_book_designer',
      'standalone_storage_1gb',
      'standalone_death_notice',
      'standalone_venue_qr',
      'standalone_event_rsvp',
      'standalone_gallery_500mb',
      'standalone_av_storage_500mb',
    ]);
    expect(result.standaloneTotalMinor).toBe(0);
    expect(result.recommendation).toBeNull();
  });

  it('does not recommend a package for a coming-soon book designer', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_book_designer',
    ]);
    expect(result.standaloneTotalMinor).toBe(0);
    expect(result.recommendation).toBeNull();
  });

  it('does not recommend Family for coming-soon extra storage', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_storage_5gb',
      'standalone_gallery_500mb',
    ]);
    expect(result.recommendation).toBeNull();
  });

  it('ignores coming-soon standalones even when the memorial already owns the features', () => {
    const result = recommendPackageForStandalones(
      catalogue,
      ['standalone_gallery_500mb', 'standalone_book_designer'],
      {
        currentPlanId: 'family',
        ownedFeatures: [
          'photoGallery',
          'tributeAudioVideo',
          'events',
          'venueSignIn',
          'deathNotice',
        ],
        ownedLimits: { storageBytes: 1024 * 1024 * 1024, galleryPhotos: 200 },
      },
    );
    expect(result.ignoredProductIds).toEqual([
      'standalone_gallery_500mb',
      'standalone_book_designer',
    ]);
    expect(result.standaloneTotalMinor).toBe(0);
    expect(result.recommendation).toBeNull();
  });
});
