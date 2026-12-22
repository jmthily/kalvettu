import { collectPublishedBookMediaIds } from './book-media.util';

describe('collectPublishedBookMediaIds', () => {
  it('collects cover IDs, canvas media refs, and death notice photos', () => {
    const ids = collectPublishedBookMediaIds({
      bookCoverMediaId: '03bcddc1-008f-4519-92c3-c30d9e988184',
      bookCoverBottomMediaId: '',
      bookConfig: {
        frontCover: {
          elements: [
            { imageRef: 'media:03bcddc1-008f-4519-92c3-c30d9e988184' },
          ],
        },
        pageBackground: {
          imageRef: 'media:c2fcd33b-4f74-4313-87a2-985782bbcf61',
        },
        deathNotice: {
          imageMediaIds: [
            '3c2dd512-8c88-404d-b117-3cfb41e49bcb',
            '1f417a54-ebf0-4a0b-a09e-9cec0ae90bac',
          ],
        },
        sectionStyles: {
          samarpanam: {
            richHtml:
              '<img src="media:d06d5c77-85aa-4e12-83bc-8f9b012f0183" />',
          },
        },
      },
    });

    expect([...ids].sort()).toEqual(
      [
        '03bcddc1-008f-4519-92c3-c30d9e988184',
        '1f417a54-ebf0-4a0b-a09e-9cec0ae90bac',
        '3c2dd512-8c88-404d-b117-3cfb41e49bcb',
        'c2fcd33b-4f74-4313-87a2-985782bbcf61',
        'd06d5c77-85aa-4e12-83bc-8f9b012f0183',
      ].sort(),
    );
  });

  it('ignores gallery selections that are not placed on the book', () => {
    const ids = collectPublishedBookMediaIds({
      bookConfig: { chapterOrder: ['photos'] },
    });
    expect(ids.size).toBe(0);
  });
});
