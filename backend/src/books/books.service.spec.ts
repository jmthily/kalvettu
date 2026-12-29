jest.mock('uuid', () => ({ v4: () => 'test-book-id' }));

import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BooksService } from './books.service';
import { BookPdfService } from './book-pdf.service';
import { buildTextPdf } from './pdf-fixtures';
import type { ProfileRecord, StaticBookRecord } from '../common/types';

function profile(overrides: Partial<ProfileRecord> = {}): ProfileRecord {
  return {
    profileId: 'mem-1',
    ownerUserSub: 'owner',
    slug: 'test',
    profileType: 'memorial',
    fullName: 'Test',
    privacyLevel: 'public',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    storageBytesUsed: 0,
    ...overrides,
  };
}

describe('BooksService', () => {
  const pdfBytes = buildTextPdf(['One', 'Two']);
  let stored: ProfileRecord;
  let objects: Map<string, Buffer>;
  let service: BooksService;
  let requireFeature: jest.Mock;
  let assertQuotaAvailable: jest.Mock;

  beforeEach(() => {
    stored = profile();
    objects = new Map();
    requireFeature = jest.fn().mockResolvedValue({
      features: ['kalvettuBook'],
      planId: 'kalvettu',
    });
    assertQuotaAvailable = jest.fn();

    const db = {
      table: () => 'KalvettuProfiles',
      update: jest.fn(async (_table, _key, updates: Partial<ProfileRecord>) => {
        stored = { ...stored, ...updates };
      }),
    };
    const s3 = {
      buildBookOriginalKey: (m: string, b: string, v: string) =>
        `memorials/${m}/books/${b}/versions/${v}/original.pdf`,
      buildBookPageKey: (m: string, b: string, v: string, n: number) =>
        `memorials/${m}/books/${b}/versions/${v}/pages/${String(n).padStart(3, '0')}.webp`,
      buildBookThumbnailKey: (m: string, b: string, v: string, n: number) =>
        `memorials/${m}/books/${b}/versions/${v}/thumbnails/${String(n).padStart(3, '0')}.webp`,
      buildBookManifestKey: (m: string, b: string, v: string) =>
        `memorials/${m}/books/${b}/versions/${v}/manifest.json`,
      getUploadUrl: jest.fn().mockResolvedValue('https://s3.example/upload'),
      getReadUrl: jest.fn(async (key: string) => `https://s3.example/read/${key}`),
      headObject: jest.fn(async (key: string) => {
        const body = objects.get(key);
        return body ? { contentLength: body.length, contentType: 'application/pdf' } : null;
      }),
      getObjectBuffer: jest.fn(async (key: string) => {
        const body = objects.get(key);
        if (!body) throw new Error('missing');
        return body;
      }),
      putObject: jest.fn(async (key: string, body: Buffer) => {
        objects.set(key, body);
      }),
    };
    const entitlements = {
      requireFeature,
      getProfile: jest.fn(async () => stored),
      getEffectiveEntitlements: jest.fn(async () => ({
        features: ['kalvettuBook'],
        planId: 'kalvettu',
        hostingStatus: 'ACTIVE',
        limits: { storageBytes: 1000 },
      })),
      assertFeatureAccess: jest.fn(),
      assertQuotaAvailable,
    };
    const history = { record: jest.fn() };
    const config = {
      get: (key: string) =>
        ({
          'books.maxPdfBytes': 50 * 1024 * 1024,
          'books.maxPages': 100,
          'books.maxConcurrentJobs': 1,
          'books.pageDpi': 72,
          'books.webpQuality': 80,
          'books.thumbnailWidth': 60,
          'books.thumbnailQuality': 70,
          'books.staleProcessingMs': 60_000,
        })[key],
    } as ConfigService;

    service = new BooksService(
      db as never,
      s3 as never,
      entitlements as never,
      new BookPdfService(config),
      history as never,
      config,
    );
  });

  it('rejects unauthorized memorials', async () => {
    const entitlements = (
      service as unknown as {
        entitlements: { getEffectiveEntitlements: jest.Mock };
      }
    ).entitlements;
    entitlements.getEffectiveEntitlements.mockResolvedValue({
      features: ['tributesWrite'],
      planId: 'free',
      hostingStatus: 'ACTIVE',
      limits: { storageBytes: 1000 },
    });
    await expect(
      service.presignUpload('mem-1', {
        fileName: 'book.pdf',
        contentType: 'application/pdf',
        fileSize: 1200,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects Family and Free packages', async () => {
    const entitlements = (
      service as unknown as {
        entitlements: { getEffectiveEntitlements: jest.Mock };
      }
    ).entitlements;
    entitlements.getEffectiveEntitlements.mockResolvedValue({
      features: ['bookPreviewBasic'],
      planId: 'family',
      hostingStatus: 'ACTIVE',
      limits: { storageBytes: 1000 },
    });
    await expect(
      service.presignUpload('mem-1', {
        fileName: 'book.pdf',
        contentType: 'application/pdf',
        fileSize: 1200,
      }),
    ).rejects.toThrow(/USD 99/);
  });

  it('rejects uploads that exceed storage quota', async () => {
    assertQuotaAvailable.mockImplementation(() => {
      throw new ForbiddenException('Storage quota exceeded');
    });
    await expect(
      service.presignUpload('mem-1', {
        fileName: 'book.pdf',
        contentType: 'application/pdf',
        fileSize: 1200,
      }),
    ).rejects.toThrow(/quota/i);
  });

  it('rejects oversized PDFs from configuration', async () => {
    await expect(
      service.presignUpload('mem-1', {
        fileName: 'book.pdf',
        contentType: 'application/pdf',
        fileSize: 60 * 1024 * 1024,
      }),
    ).rejects.toThrow(/limit/i);
  });

  it('converts a confirmed PDF and can retry after failure', async () => {
    const presign = await service.presignUpload('mem-1', {
      fileName: 'kalvettu.pdf',
      contentType: 'application/pdf',
      fileSize: pdfBytes.length,
    });
    expect(stored.staticBook?.processingStatus).toBe('UPLOADING');
    expect(stored.staticBook?.publicationState).toBe('UNPUBLISHED');

    const originalKey = stored.staticBook!.originalKey;
    objects.set(originalKey, pdfBytes);

    const confirmed = await service.confirmUpload('mem-1', 'admin', {
      bookId: presign.bookId,
      versionId: presign.versionId,
      fileName: 'kalvettu.pdf',
      fileSize: pdfBytes.length,
    });
    expect(confirmed.processingStatus).toBe('PROCESSING');

    await waitFor(() => stored.staticBook?.processingStatus === 'READY');
    const ready = await service.getStatus('mem-1');
    expect(ready.processingStatus).toBe('READY');
    expect(ready.publicationState).toBe('UNPUBLISHED');
    expect(ready.pageCount).toBe(2);
    expect(ready.pages).toHaveLength(2);
    expect(ready.originalPdfUrl).toContain('original.pdf');
    expect(objects.has(originalKey)).toBe(true);

    stored = {
      ...stored,
      staticBook: {
        ...(stored.staticBook as StaticBookRecord),
        processingStatus: 'FAILED',
        error: 'Conversion failed',
      },
    };
    const retried = await service.retry('mem-1', 'admin');
    expect(retried.processingStatus).toBe('PROCESSING');
    await waitFor(() => stored.staticBook?.processingStatus === 'READY');
    expect(stored.staticBook?.pageCount).toBe(2);
  }, 30000);

  it('records an actionable error when conversion fails', async () => {
    const presign = await service.presignUpload('mem-1', {
      fileName: 'broken.pdf',
      contentType: 'application/pdf',
      fileSize: 12,
    });
    objects.set(stored.staticBook!.originalKey, Buffer.from('not a pdf!!!'));
    await service.confirmUpload('mem-1', 'admin', {
      bookId: presign.bookId,
      versionId: presign.versionId,
      fileName: 'broken.pdf',
      fileSize: 12,
    });
    await waitFor(() => stored.staticBook?.processingStatus === 'FAILED');
    expect(stored.staticBook?.error).toMatch(/not a valid PDF/i);
  });
});

async function waitFor(predicate: () => boolean, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Timed out waiting for book processing');
}
