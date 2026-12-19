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
  it('does not recommend a package for a single cheap standalone', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_event_rsvp',
    ]);
    expect(result.standaloneTotalMinor).toBe(499);
    expect(result.recommendation).toBeNull();
  });

  it('does not recommend Family when the 10-year package costs more than the selection', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_venue_qr',
      'standalone_event_rsvp',
      'standalone_gallery_500mb',
      'standalone_av_storage_500mb',
    ]);
    expect(result.standaloneTotalMinor).toBe(3996);
    expect(result.recommendation).toBeNull();
  });

  it('does not recommend Kalvettu when the basket is cheaper than USD 99', () => {
    const result = recommendPackageForStandalones(catalogue, USER_EXAMPLE_IDS);
    expect(result.standaloneTotalMinor).toBe(4995);
    expect(result.recommendation).toBeNull();
  });

  it('does not claim Family covers a premium death notice', () => {
    const family = catalogue.products.find((p) => p.productId === 'pkg_family')!;
    const death = catalogue.products.find(
      (p) => p.productId === 'standalone_death_notice',
    )!;
    expect(packageCoversStandalone(family, death)).toBe(false);
  });

  it('recommends Kalvettu one-time when covering standalones cost more than USD 99', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_book_designer',
      'standalone_storage_1gb',
      'standalone_death_notice',
      'standalone_venue_qr',
      'standalone_event_rsvp',
      'standalone_gallery_500mb',
      'standalone_av_storage_500mb',
    ]);
    expect(result.standaloneTotalMinor).toBe(10993);
    expect(result.recommendation?.packageId).toBe('kalvettu');
    expect(result.recommendation?.billingInterval).toBe('one_time');
    expect(result.recommendation?.priceMinor).toBe(9900);
  });

  it('does not recommend Kalvettu annual for a book designer that costs less alone', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_book_designer',
    ]);
    expect(result.standaloneTotalMinor).toBe(4999);
    expect(result.recommendation).toBeNull();
  });

  it('does not recommend Family for 5 GB extra storage it cannot cover', () => {
    const result = recommendPackageForStandalones(catalogue, [
      'standalone_storage_5gb',
      'standalone_gallery_500mb',
    ]);
    expect(result.recommendation).toBeNull();
  });

  it('skips standalones the memorial already owns', () => {
    const result = recommendPackageForStandalones(
      catalogue,
      ['standalone_gallery_500mb', 'standalone_death_notice'],
      {
        currentPlanId: 'family',
        ownedFeatures: [
          'photoGallery',
          'tributeAudioVideo',
          'events',
          'venueSignIn',
        ],
        ownedLimits: { storageBytes: 1024 * 1024 * 1024, galleryPhotos: 200 },
      },
    );
    expect(result.alreadyCoveredProductIds).toContain('standalone_gallery_500mb');
    expect(result.standaloneTotalMinor).toBe(999);
    expect(result.recommendation).toBeNull();
  });
});
