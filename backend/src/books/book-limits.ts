import { ConfigService } from '@nestjs/config';

export interface BookLimits {
  maxPdfBytes: number;
  maxPages: number;
  maxConcurrentJobs: number;
  pageDpi: number;
  webpQuality: number;
  thumbnailWidth: number;
  thumbnailQuality: number;
  staleProcessingMs: number;
}

const DEFAULTS: BookLimits = {
  maxPdfBytes: 50 * 1024 * 1024,
  maxPages: 100,
  maxConcurrentJobs: 1,
  pageDpi: 150,
  webpQuality: 82,
  thumbnailWidth: 200,
  thumbnailQuality: 70,
  staleProcessingMs: 10 * 60 * 1000,
};

function positiveInt(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function readBookLimits(config: ConfigService): BookLimits {
  return {
    maxPdfBytes: positiveInt(
      config.get('books.maxPdfBytes'),
      DEFAULTS.maxPdfBytes,
    ),
    maxPages: positiveInt(config.get('books.maxPages'), DEFAULTS.maxPages),
    maxConcurrentJobs: positiveInt(
      config.get('books.maxConcurrentJobs'),
      DEFAULTS.maxConcurrentJobs,
    ),
    pageDpi: positiveInt(config.get('books.pageDpi'), DEFAULTS.pageDpi),
    webpQuality: positiveInt(
      config.get('books.webpQuality'),
      DEFAULTS.webpQuality,
    ),
    thumbnailWidth: positiveInt(
      config.get('books.thumbnailWidth'),
      DEFAULTS.thumbnailWidth,
    ),
    thumbnailQuality: positiveInt(
      config.get('books.thumbnailQuality'),
      DEFAULTS.thumbnailQuality,
    ),
    staleProcessingMs: positiveInt(
      config.get('books.staleProcessingMs'),
      DEFAULTS.staleProcessingMs,
    ),
  };
}
