import { ConfigService } from '@nestjs/config';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { BookPdfService } from './book-pdf.service';
import {
  buildEncryptedPdf,
  buildJpegPdf,
  buildTextPdf,
} from './pdf-fixtures';

function config(overrides: Record<string, number> = {}): ConfigService {
  const values: Record<string, number> = {
    'books.maxPdfBytes': 50 * 1024 * 1024,
    'books.maxPages': 100,
    'books.maxConcurrentJobs': 1,
    'books.pageDpi': 72,
    'books.webpQuality': 82,
    'books.thumbnailWidth': 80,
    'books.thumbnailQuality': 70,
    'books.staleProcessingMs': 1000,
    ...overrides,
  };
  return {
    get: (key: string) => values[key],
  } as ConfigService;
}

describe('BookPdfService', () => {
  const service = new BookPdfService(config());

  it('inspects a valid one-page PDF', async () => {
    const pdf = buildTextPdf(['Kalvettu']);
    await expect(service.inspectPdf(pdf)).resolves.toEqual({ pageCount: 1 });
  });

  it('inspects a multi-page PDF', async () => {
    const pdf = buildTextPdf(['One', 'Two', 'Three']);
    await expect(service.inspectPdf(pdf)).resolves.toEqual({ pageCount: 3 });
  });

  it('rejects an invalid PDF', async () => {
    await expect(service.inspectPdf(Buffer.from('not a pdf'))).rejects.toThrow(
      /not a valid PDF/i,
    );
  });

  it('rejects an oversized PDF', async () => {
    const small = new BookPdfService(config({ 'books.maxPdfBytes': 32 }));
    await expect(small.inspectPdf(buildTextPdf(['Too big']))).rejects.toThrow(
      /larger than/i,
    );
  });

  it('rejects an encrypted PDF', async () => {
    await expect(service.inspectPdf(buildEncryptedPdf())).rejects.toThrow(
      /encrypted/i,
    );
  });

  it('rejects a PDF over the page limit', async () => {
    const limited = new BookPdfService(config({ 'books.maxPages': 2 }));
    await expect(
      limited.inspectPdf(buildTextPdf(['A', 'B', 'C'])),
    ).rejects.toThrow(/maximum is 2/);
  });

  it('converts pages to compressed WebP images and thumbnails', async () => {
    const pages: Array<{ webp: Buffer; thumbnail: Buffer; width: number }> = [];
    await service.convertPdf(buildTextPdf(['One', 'Two']), async (page) => {
      pages.push(page);
    });
    expect(pages).toHaveLength(2);
    const pageMeta = await sharp(pages[0].webp).metadata();
    const thumbMeta = await sharp(pages[0].thumbnail).metadata();
    expect(pageMeta.format).toBe('webp');
    expect(thumbMeta.format).toBe('webp');
    expect(thumbMeta.width).toBeLessThanOrEqual(80);
    expect(pages[0].webp.length).toBeGreaterThan(100);
  });

  it('preserves photograph detail from an embedded JPEG', async () => {
    const width = 240;
    const height = 320;
    const jpeg = await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 180, g: 40, b: 40 },
      },
    })
      .composite([
        {
          input: await sharp({
            create: {
              width: 80,
              height: 80,
              channels: 3,
              background: { r: 20, g: 90, b: 180 },
            },
          })
            .png()
            .toBuffer(),
          left: 40,
          top: 40,
        },
      ])
      .jpeg({ quality: 92 })
      .toBuffer();

    const pages: Buffer[] = [];
    await service.convertPdf(buildJpegPdf(jpeg, width, height), async (page) => {
      pages.push(page.webp);
    });
    const rendered = sharp(pages[0]);
    const meta = await rendered.metadata();
    expect(meta.width).toBe(width);
    expect(meta.height).toBe(height);
    const stats = await sharp(pages[0]).stats();
    const red = stats.channels[0].mean;
    const blue = stats.channels[2].mean;
    expect(red).toBeGreaterThan(80);
    expect(blue).toBeGreaterThan(20);
    expect(meta.size).toBeGreaterThan(0);
  });

  it('renders Tamil text from the sample Kalvettu PDF', async () => {
    const samplePath = join(
      __dirname,
      '../../../docs/samples/sample-kalvettu-book.pdf',
    );
    if (!existsSync(samplePath)) {
      throw new Error('Sample Kalvettu PDF is missing');
    }
    const sample = readFileSync(samplePath);
    const inspected = await service.inspectPdf(sample);
    expect(inspected.pageCount).toBe(23);

    let first: Buffer | undefined;
    await service.convertPdf(sample, async (page) => {
      if (page.pageNumber === 1) first = page.webp;
      if (page.pageNumber === 1) {
        // Convert only the first page for this assertion by throwing after it.
        throw new Error('stop-after-first-page');
      }
    }).catch((err: Error) => {
      if (err.message !== 'stop-after-first-page') throw err;
    });

    expect(first).toBeDefined();
    const meta = await sharp(first!).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBeGreaterThan(500);
    const stats = await sharp(first!).greyscale().stats();
    expect(stats.channels[0].stdev).toBeGreaterThan(20);
  }, 30000);
});
