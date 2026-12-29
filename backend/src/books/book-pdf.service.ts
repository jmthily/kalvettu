import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { createCanvas } from '@napi-rs/canvas';
import sharp from 'sharp';
import { readBookLimits, type BookLimits } from './book-limits';

const nodeRequire = createRequire(__filename);

export interface RenderedBookPage {
  pageNumber: number;
  webp: Buffer;
  thumbnail: Buffer;
  width: number;
  height: number;
}

export class BookPdfError extends BadRequestException {
  constructor(message: string) {
    super(message);
  }
}

type PdfJsModule = {
  getDocument: (src: Record<string, unknown>) => {
    promise: Promise<PdfDocument>;
    destroy?: () => Promise<void>;
  };
  GlobalWorkerOptions: { workerSrc: string };
};

type PdfDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPage>;
  cleanup?: () => Promise<void>;
};

type PdfPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: Record<string, unknown>) => { promise: Promise<void> };
  cleanup?: () => void;
};

@Injectable()
export class BookPdfService {
  private pdfjs?: PdfJsModule;

  constructor(private readonly config: ConfigService) {}

  limits(): BookLimits {
    return readBookLimits(this.config);
  }

  assertPdfUpload(contentType: string, fileSize: number, fileName: string) {
    const limits = this.limits();
    const baseType = contentType.split(';')[0].trim().toLowerCase();
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (baseType !== 'application/pdf' && ext !== 'pdf') {
      throw new BookPdfError('Upload a PDF file.');
    }
    if (baseType && baseType !== 'application/pdf' && baseType !== 'application/octet-stream') {
      throw new BookPdfError('Upload a PDF file.');
    }
    if (!fileSize || fileSize <= 0) {
      throw new BookPdfError('The PDF file is empty.');
    }
    if (fileSize > limits.maxPdfBytes) {
      throw new BookPdfError(
        `This PDF is larger than the ${formatMb(limits.maxPdfBytes)} MB limit.`,
      );
    }
  }

  async inspectPdf(buffer: Buffer): Promise<{ pageCount: number }> {
    this.assertPdfBytes(buffer);
    const doc = await this.openPdf(buffer);
    try {
      const pageCount = doc.numPages;
      const { maxPages } = this.limits();
      if (!pageCount || pageCount < 1) {
        throw new BookPdfError('This PDF has no pages.');
      }
      if (pageCount > maxPages) {
        throw new BookPdfError(
          `This PDF has ${pageCount} pages. The maximum is ${maxPages}.`,
        );
      }
      return { pageCount };
    } finally {
      await doc.cleanup?.();
    }
  }

  async convertPdf(
    buffer: Buffer,
    onPage: (page: RenderedBookPage, pageCount: number) => Promise<void>,
  ): Promise<{ pageCount: number }> {
    const { pageCount } = await this.inspectPdf(buffer);
    const doc = await this.openPdf(buffer);
    try {
      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        const rendered = await this.renderPage(doc, pageNumber);
        await onPage(rendered, pageCount);
      }
      return { pageCount };
    } finally {
      await doc.cleanup?.();
    }
  }

  private assertPdfBytes(buffer: Buffer) {
    const limits = this.limits();
    if (!buffer?.length) {
      throw new BookPdfError('The PDF file is empty.');
    }
    if (buffer.length > limits.maxPdfBytes) {
      throw new BookPdfError(
        `This PDF is larger than the ${formatMb(limits.maxPdfBytes)} MB limit.`,
      );
    }
    if (buffer.subarray(0, 5).toString('utf8') !== '%PDF-') {
      throw new BookPdfError('This file is not a valid PDF.');
    }
    if (buffer.includes(Buffer.from('/Encrypt'))) {
      throw new BookPdfError(
        'This PDF is encrypted. Remove the password and upload again.',
      );
    }
  }

  private async openPdf(buffer: Buffer): Promise<PdfDocument> {
    try {
      const pdfjs = await this.loadPdfJs();
      const loading = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        disableFontFace: false,
        isEvalSupported: false,
        useSystemFonts: true,
        verbosity: 0,
      });
      return await loading.promise;
    } catch (err) {
      throw mapPdfError(err);
    }
  }

  private async renderPage(
    doc: PdfDocument,
    pageNumber: number,
  ): Promise<RenderedBookPage> {
    const limits = this.limits();
    const page = await doc.getPage(pageNumber);
    try {
      const viewport = page.getViewport({ scale: limits.pageDpi / 72 });
      const width = Math.max(1, Math.ceil(viewport.width));
      const height = Math.max(1, Math.ceil(viewport.height));
      const canvas = createCanvas(width, height);
      const context = canvas.getContext('2d');
      await page.render({
        canvasContext: context,
        viewport,
        canvas,
      }).promise;
      const png = canvas.toBuffer('image/png');
      const webp = await sharp(png)
        .webp({ quality: limits.webpQuality, effort: 4 })
        .toBuffer();
      const thumbnail = await sharp(png)
        .resize({ width: limits.thumbnailWidth, withoutEnlargement: true })
        .webp({ quality: limits.thumbnailQuality, effort: 4 })
        .toBuffer();
      canvas.width = 0;
      canvas.height = 0;
      return { pageNumber, webp, thumbnail, width, height };
    } finally {
      page.cleanup?.();
    }
  }

  private async loadPdfJs(): Promise<PdfJsModule> {
    if (this.pdfjs) return this.pdfjs;
    const pdfjs = (await import(
      pathToFileURL(nodeRequire.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href
    )) as PdfJsModule;
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
      nodeRequire.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs'),
    ).href;
    this.pdfjs = pdfjs;
    return pdfjs;
  }
}

function mapPdfError(err: unknown): BookPdfError {
  if (err instanceof BookPdfError) return err;
  const name = (err as { name?: string })?.name ?? '';
  const message = (err as { message?: string })?.message ?? '';
  if (name === 'PasswordException' || /password/i.test(message)) {
    return new BookPdfError(
      'This PDF is encrypted. Remove the password and upload again.',
    );
  }
  if (name === 'InvalidPDFException' || /invalid pdf/i.test(message)) {
    return new BookPdfError('This file is not a valid PDF.');
  }
  return new BookPdfError(
    'The PDF could not be read. Upload a standard, unencrypted PDF.',
  );
}

function formatMb(bytes: number): string {
  return String(Math.round((bytes / (1024 * 1024)) * 10) / 10);
}
