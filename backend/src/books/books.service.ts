import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { PlanId } from '../billing/catalogue/product-catalogue.v2';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { S3Service } from '../s3/s3.service';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';
import { HistoryService } from '../history/history.service';
import type {
  ProfileRecord,
  StaticBookRecord,
} from '../common/types';
import { isoNow, newId } from '../common/utils';
import { BookPdfService } from './book-pdf.service';
import { readBookLimits } from './book-limits';
import { ConfirmBookPdfDto, PresignBookPdfDto } from './dto/book.dto';

export interface StaticBookPageDto {
  pageNumber: number;
  url: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
}

export interface StaticBookStatusDto {
  bookId: string | null;
  versionId: string | null;
  processingStatus: StaticBookRecord['processingStatus'] | null;
  publicationState: StaticBookRecord['publicationState'] | null;
  fileName: string | null;
  fileSize: number | null;
  pageCount: number | null;
  processedPages: number | null;
  error: string | null;
  originalPdfUrl: string | null;
  pages: StaticBookPageDto[];
  limits: {
    maxPdfBytes: number;
    maxPages: number;
    maxConcurrentJobs: number;
  };
}

interface BookManifest {
  bookId: string;
  versionId: string;
  pageCount: number;
  pages: Array<{
    pageNumber: number;
    width: number;
    height: number;
  }>;
}

@Injectable()
export class BooksService {
  private readonly logger = new Logger(BooksService.name);
  private activeJobs = 0;
  private readonly queue: Array<() => Promise<void>> = [];
  private readonly running = new Set<string>();

  constructor(
    private readonly db: DynamoDbService,
    private readonly s3: S3Service,
    private readonly entitlements: EntitlementsService,
    private readonly pdf: BookPdfService,
    private readonly history: HistoryService,
    private readonly config: ConfigService,
  ) {}

  async limits(memorialId: string) {
    await this.requireBookAccess(memorialId);
    return this.publicLimits();
  }

  private publicLimits() {
    const limits = readBookLimits(this.config);
    return {
      maxPdfBytes: limits.maxPdfBytes,
      maxPages: limits.maxPages,
      maxConcurrentJobs: limits.maxConcurrentJobs,
    };
  }

  async getStatus(memorialId: string): Promise<StaticBookStatusDto> {
    await this.requireBookAccess(memorialId);
    const profile = await this.entitlements.getProfile(memorialId);
    return this.toStatusDto(profile);
  }

  async presignUpload(memorialId: string, dto: PresignBookPdfDto) {
    const profile = await this.requireBookAccess(memorialId);
    this.pdf.assertPdfUpload(dto.contentType, dto.fileSize, dto.fileName);
    const ent = await this.entitlements.getEffectiveEntitlements(profile);
    this.entitlements.assertQuotaAvailable(ent, profile, dto.fileSize);

    const bookId = profile.staticBook?.bookId ?? newId();
    const versionId = newId();
    const originalKey = this.s3.buildBookOriginalKey(
      memorialId,
      bookId,
      versionId,
    );
    const uploadUrl = await this.s3.getUploadUrl(originalKey, 'application/pdf');
    const now = isoNow();
    const record: StaticBookRecord = {
      bookId,
      versionId,
      processingStatus: 'UPLOADING',
      publicationState: profile.staticBook?.publicationState ?? 'UNPUBLISHED',
      fileName: dto.fileName,
      fileSize: dto.fileSize,
      originalKey,
      createdAt: now,
      updatedAt: now,
    };
    await this.saveStaticBook(memorialId, record);
    return { bookId, versionId, uploadUrl };
  }

  async confirmUpload(
    memorialId: string,
    userSub: string,
    dto: ConfirmBookPdfDto,
  ): Promise<StaticBookStatusDto> {
    const profile = await this.requireBookAccess(memorialId);
    const current = profile.staticBook;
    if (
      !current ||
      current.bookId !== dto.bookId ||
      current.versionId !== dto.versionId
    ) {
      throw new BadRequestException(
        'This upload is no longer current. Choose the PDF again.',
      );
    }
    if (
      current.processingStatus === 'PROCESSING' ||
      current.processingStatus === 'READY'
    ) {
      return this.toStatusDto({ ...profile, staticBook: current });
    }

    const head = await this.s3.headObject(current.originalKey);
    if (!head) {
      throw new BadRequestException(
        'The PDF did not finish uploading. Try again.',
      );
    }
    this.pdf.assertPdfUpload('application/pdf', head.contentLength, dto.fileName);
    const ent = await this.entitlements.getEffectiveEntitlements(profile);
    this.entitlements.assertQuotaAvailable(ent, profile, head.contentLength);

    const next: StaticBookRecord = {
      ...current,
      fileName: dto.fileName,
      fileSize: head.contentLength,
      processingStatus: 'PROCESSING',
      processedPages: 0,
      error: undefined,
      updatedAt: isoNow(),
    };
    await this.saveStaticBook(memorialId, next);
    this.enqueue(memorialId, next.bookId, next.versionId, userSub);
    return this.toStatusDto({ ...profile, staticBook: next });
  }

  async retry(
    memorialId: string,
    userSub: string,
  ): Promise<StaticBookStatusDto> {
    const profile = await this.requireBookAccess(memorialId);
    const current = profile.staticBook;
    if (!current) {
      throw new NotFoundException('No uploaded Kalvettu PDF to retry.');
    }
    if (current.processingStatus === 'READY') {
      return this.toStatusDto(profile);
    }
    if (
      current.processingStatus === 'PROCESSING' &&
      !this.isStale(current)
    ) {
      return this.toStatusDto(profile);
    }
    const head = await this.s3.headObject(current.originalKey);
    if (!head) {
      throw new BadRequestException(
        'The original PDF is missing. Upload the file again.',
      );
    }
    const next: StaticBookRecord = {
      ...current,
      processingStatus: 'PROCESSING',
      processedPages: 0,
      error: undefined,
      updatedAt: isoNow(),
    };
    await this.saveStaticBook(memorialId, next);
    this.enqueue(memorialId, next.bookId, next.versionId, userSub);
    return this.toStatusDto({ ...profile, staticBook: next });
  }

  private async requireBookAccess(memorialId: string): Promise<ProfileRecord> {
    const profile = await this.entitlements.getProfile(memorialId);
    const ent = await this.entitlements.getEffectiveEntitlements(profile);
    if (!isKalvettuPackage(ent.planId)) {
      throw new ForbiddenException(
        'Uploading an existing Kalvettu is included in the Kalvettu USD 99 package.',
      );
    }
    this.entitlements.assertFeatureAccess(ent, 'kalvettuBook');
    return profile;
  }

  private enqueue(
    memorialId: string,
    bookId: string,
    versionId: string,
    userSub: string,
  ) {
    const jobKey = `${memorialId}:${versionId}`;
    if (this.running.has(jobKey)) return;
    this.running.add(jobKey);
    this.queue.push(async () => {
      try {
        await this.processVersion(memorialId, bookId, versionId, userSub);
      } finally {
        this.running.delete(jobKey);
      }
    });
    this.pump();
  }

  private pump() {
    const max = readBookLimits(this.config).maxConcurrentJobs;
    while (this.activeJobs < max && this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job) return;
      this.activeJobs += 1;
      void job().finally(() => {
        this.activeJobs -= 1;
        this.pump();
      });
    }
  }

  private async processVersion(
    memorialId: string,
    bookId: string,
    versionId: string,
    userSub: string,
  ) {
    const profile = await this.entitlements.getProfile(memorialId);
    const current = profile.staticBook;
    if (!current || current.versionId !== versionId) return;

    try {
      const pdfBuffer = await this.s3.getObjectBuffer(current.originalKey);
      const { pageCount } = await this.pdf.inspectPdf(pdfBuffer);
      await this.patchStaticBook(memorialId, versionId, {
        pageCount,
        processedPages: 0,
        processingStatus: 'PROCESSING',
        error: undefined,
      });

      const pages: BookManifest['pages'] = [];
      let storedBytes = pdfBuffer.length;
      await this.pdf.convertPdf(pdfBuffer, async (page, total) => {
        const pageKey = this.s3.buildBookPageKey(
          memorialId,
          bookId,
          versionId,
          page.pageNumber,
        );
        const thumbKey = this.s3.buildBookThumbnailKey(
          memorialId,
          bookId,
          versionId,
          page.pageNumber,
        );
        await this.s3.putObject(pageKey, page.webp, 'image/webp');
        await this.s3.putObject(thumbKey, page.thumbnail, 'image/webp');
        storedBytes += page.webp.length + page.thumbnail.length;
        pages.push({
          pageNumber: page.pageNumber,
          width: page.width,
          height: page.height,
        });
        await this.patchStaticBook(memorialId, versionId, {
          pageCount: total,
          processedPages: page.pageNumber,
        });
      });

      const latest = await this.entitlements.getProfile(memorialId);
      const ent = await this.entitlements.getEffectiveEntitlements(latest);
      this.entitlements.assertQuotaAvailable(ent, latest, storedBytes);

      const manifest: BookManifest = {
        bookId,
        versionId,
        pageCount,
        pages,
      };
      const manifestBody = Buffer.from(JSON.stringify(manifest), 'utf8');
      storedBytes += manifestBody.length;
      await this.s3.putObject(
        this.s3.buildBookManifestKey(memorialId, bookId, versionId),
        manifestBody,
        'application/json',
      );

      const alreadyStored = latest.staticBook?.storedBytes ?? 0;
      await this.patchStaticBook(memorialId, versionId, {
        processingStatus: 'READY',
        publicationState: latest.staticBook?.publicationState ?? 'UNPUBLISHED',
        pageCount,
        processedPages: pageCount,
        storedBytes,
        error: undefined,
      });
      if (storedBytes > alreadyStored) {
        await this.addStorageUsage(memorialId, storedBytes - alreadyStored);
      }
      await this.history.record({
        memorialId,
        actorEmail: userSub,
        actorSub: userSub,
        action: 'update',
        entity: 'memorial',
        entityId: memorialId,
        summary: `Generated static Kalvettu book from ${current.fileName} (${pageCount} pages)`,
      });
    } catch (err) {
      const message = actionableError(err);
      this.logger.warn(
        `Static book conversion failed for ${memorialId}/${versionId}: ${message}`,
      );
      if (err instanceof Error && err.stack) {
        this.logger.debug(err.stack);
      }
      await this.patchStaticBook(memorialId, versionId, {
        processingStatus: 'FAILED',
        error: message,
      });
    }
  }

  private async toStatusDto(
    profile: ProfileRecord,
  ): Promise<StaticBookStatusDto> {
    const limits = this.publicLimits();
    const book = profile.staticBook;
    if (!book) {
      return {
        bookId: null,
        versionId: null,
        processingStatus: null,
        publicationState: null,
        fileName: null,
        fileSize: null,
        pageCount: null,
        processedPages: null,
        error: null,
        originalPdfUrl: null,
        pages: [],
        limits,
      };
    }

    const pages: StaticBookPageDto[] = [];
    if (book.processingStatus === 'READY' && book.pageCount) {
      const manifest = await this.readManifest(profile.profileId, book);
      for (let pageNumber = 1; pageNumber <= book.pageCount; pageNumber += 1) {
        const meta = manifest?.pages.find((p) => p.pageNumber === pageNumber);
        pages.push({
          pageNumber,
          url: await this.s3.getReadUrl(
            this.s3.buildBookPageKey(
              profile.profileId,
              book.bookId,
              book.versionId,
              pageNumber,
            ),
            60 * 60,
            { inline: true },
          ),
          thumbnailUrl: await this.s3.getReadUrl(
            this.s3.buildBookThumbnailKey(
              profile.profileId,
              book.bookId,
              book.versionId,
              pageNumber,
            ),
            60 * 60,
            { inline: true },
          ),
          width: meta?.width,
          height: meta?.height,
        });
      }
    }

    return {
      bookId: book.bookId,
      versionId: book.versionId,
      processingStatus: book.processingStatus,
      publicationState: book.publicationState,
      fileName: book.fileName,
      fileSize: book.fileSize,
      pageCount: book.pageCount ?? null,
      processedPages: book.processedPages ?? null,
      error: book.error ?? null,
      originalPdfUrl:
        book.processingStatus === 'READY'
          ? await this.s3.getReadUrl(book.originalKey, 60 * 60, { inline: true })
          : null,
      pages,
      limits,
    };
  }

  private async readManifest(
    memorialId: string,
    book: StaticBookRecord,
  ): Promise<BookManifest | null> {
    try {
      const buf = await this.s3.getObjectBuffer(
        this.s3.buildBookManifestKey(memorialId, book.bookId, book.versionId),
      );
      return JSON.parse(buf.toString('utf8')) as BookManifest;
    } catch {
      return null;
    }
  }

  private async saveStaticBook(memorialId: string, staticBook: StaticBookRecord) {
    await this.db.update(this.db.table('profiles'), { profileId: memorialId }, {
      staticBook,
      updatedAt: isoNow(),
    });
  }

  private async patchStaticBook(
    memorialId: string,
    versionId: string,
    patch: Partial<StaticBookRecord>,
  ) {
    const profile = await this.entitlements.getProfile(memorialId);
    if (!profile.staticBook || profile.staticBook.versionId !== versionId) {
      return;
    }
    await this.saveStaticBook(memorialId, {
      ...profile.staticBook,
      ...patch,
      updatedAt: isoNow(),
    });
  }

  private async addStorageUsage(memorialId: string, bytes: number) {
    const profile = await this.entitlements.getProfile(memorialId);
    const used = Number(profile.storageBytesUsed ?? 0) + bytes;
    await this.db.update(this.db.table('profiles'), { profileId: memorialId }, {
      storageBytesUsed: used,
      updatedAt: isoNow(),
    });
  }

  private isStale(book: StaticBookRecord): boolean {
    const age = Date.now() - Date.parse(book.updatedAt);
    return Number.isFinite(age) && age > readBookLimits(this.config).staleProcessingMs;
  }
}

function isKalvettuPackage(planId: PlanId): boolean {
  return planId === 'kalvettu' || planId === 'legacy';
}

function actionableError(err: unknown): string {
  if (err instanceof ForbiddenException) {
    return exceptionMessage(err);
  }
  if (err instanceof BadRequestException || err instanceof Error) {
    const message =
      err instanceof BadRequestException
        ? exceptionMessage(err)
        : err.message;
    if (message) return message;
  }
  return 'Conversion failed. Retry processing, or upload the PDF again.';
}

function exceptionMessage(err: BadRequestException | ForbiddenException): string {
  const res = err.getResponse();
  if (typeof res === 'string') return res;
  if (res && typeof res === 'object' && 'message' in res) {
    const message = (res as { message?: string | string[] }).message;
    return Array.isArray(message) ? message.join(', ') : message || err.message;
  }
  return err.message;
}
