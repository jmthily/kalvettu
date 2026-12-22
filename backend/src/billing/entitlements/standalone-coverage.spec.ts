import { PRODUCT_CATALOGUE_V2, FAMILY_FEATURES, KALVETTU_FEATURES, FREE_FEATURES } from '../catalogue/product-catalogue.v2';
import {
  coverageForStandalone,
  memorialAlreadyHasStandalone,
  previewStandaloneCheckout,
} from './standalone-coverage';

const standalones = PRODUCT_CATALOGUE_V2.products.filter(
  (p) => p.kind === 'standalone',
);

function product(id: string) {
  return standalones.find((p) => p.productId === id)!;
}

describe('standalone coverage', () => {
  it('treats Family package features as already included', () => {
    expect(
      memorialAlreadyHasStandalone(product('standalone_venue_qr'), FAMILY_FEATURES),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(product('standalone_event_rsvp'), FAMILY_FEATURES),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_gallery_500mb'),
        FAMILY_FEATURES,
      ),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_av_storage_500mb'),
        FAMILY_FEATURES,
      ),
    ).toBe(true);
  });

  it('blocks Family from paying for death notice again, and still allows the book designer', () => {
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_death_notice'),
        FAMILY_FEATURES,
      ),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_book_designer'),
        FAMILY_FEATURES,
      ),
    ).toBe(false);
  });

  it('treats Family events as covering remembrance invitations', () => {
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_day31_invitation'),
        FAMILY_FEATURES,
      ),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_anniversary_invitation'),
        FAMILY_FEATURES,
      ),
    ).toBe(true);
  });

  it('lets Remembrance buy a 31st-day invitation without unlocking annual invitations', () => {
    expect(
      memorialAlreadyHasStandalone(product('standalone_day31_invitation'), [
        ...FREE_FEATURES,
        'day31Invitation',
      ]),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_anniversary_invitation'),
        [...FREE_FEATURES, 'day31Invitation'],
      ),
    ).toBe(false);
  });

  it('does not treat extra storage as already included', () => {
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_storage_1gb'),
        FAMILY_FEATURES,
      ),
    ).toBe(false);
  });

  it('keeps premium death notice payable on Remembrance', () => {
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_death_notice'),
        FREE_FEATURES,
      ),
    ).toBe(false);
  });

  it('shows Kalvettu print-ready PDF and book QR as included even while coming soon', () => {
    const pdf = coverageForStandalone(
      product('standalone_kalvettu_pdf'),
      KALVETTU_FEATURES,
      KALVETTU_FEATURES,
    );
    const qr = coverageForStandalone(
      product('standalone_memorial_book_qr'),
      KALVETTU_FEATURES,
      KALVETTU_FEATURES,
    );
    expect(pdf.included).toBe(true);
    expect(pdf.reason).toBe('included_in_package');
    expect(qr.included).toBe(true);
    expect(qr.reason).toBe('included_in_package');
  });

  it('keeps print-ready PDF and book QR coming soon on Family', () => {
    const pdf = coverageForStandalone(
      product('standalone_kalvettu_pdf'),
      FAMILY_FEATURES,
      FAMILY_FEATURES,
    );
    expect(pdf.included).toBe(false);
    expect(pdf.reason).toBe('coming_soon');
    expect(
      coverageForStandalone(
        product('standalone_memorial_book_qr'),
        FAMILY_FEATURES,
        FAMILY_FEATURES,
      ).reason,
    ).toBe('coming_soon');
  });

  it('lets Remembrance buy gallery and venue QR', () => {
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_gallery_500mb'),
        FREE_FEATURES,
      ),
    ).toBe(false);
    expect(
      memorialAlreadyHasStandalone(product('standalone_venue_qr'), FREE_FEATURES),
    ).toBe(false);
  });

  it('blocks Kalvettu from paying for death notice or book designer again', () => {
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_death_notice'),
        KALVETTU_FEATURES,
      ),
    ).toBe(true);
    expect(
      memorialAlreadyHasStandalone(
        product('standalone_book_designer'),
        KALVETTU_FEATURES,
      ),
    ).toBe(true);
  });

  it('drops included items from the payable checkout total', () => {
    const preview = previewStandaloneCheckout(
      standalones,
      [
        'standalone_venue_qr',
        'standalone_death_notice',
        'standalone_storage_1gb',
      ],
      FAMILY_FEATURES,
      FAMILY_FEATURES,
    );
    expect(preview.blocked.map((item) => item.productId)).toEqual([
      'standalone_venue_qr',
      'standalone_death_notice',
    ]);
    expect(preview.payable.map((item) => item.productId)).toEqual([
      'standalone_storage_1gb',
    ]);
    expect(preview.payableTotalMinor).toBe(999);
  });
});
