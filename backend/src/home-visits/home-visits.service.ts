import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { isoNow, newId, omitUndefined } from '../common/utils';
import type { HomeVisitRecord } from '../common/types';
import { CreateHomeVisitDto } from './dto/create-home-visit.dto';
import { UpdateHomeVisitDto } from './dto/update-home-visit.dto';

export const MAX_HOME_VISIT_PHOTOS = 6;
const S3_PHOTO_PREFIX = 's3:';

function isMissingTable(err: unknown): boolean {
  const name = (err as { name?: string })?.name ?? '';
  const msg = err instanceof Error ? err.message : String(err);
  return name === 'ResourceNotFoundException' || /Requested resource not found/i.test(msg);
}

@Injectable()
export class HomeVisitsService {
  private readonly logger = new Logger(HomeVisitsService.name);

  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
  ) {}

  private table() {
    return this.config.get<string>('dynamodb.homeVisits') ?? 'KalvettuHomeVisits';
  }

  private missingTableError() {
    return new ServiceUnavailableException(
      'KalvettuHomeVisits table is missing. Create it with the AWS CLI (see infrastructure/dynamodb-tables.md).',
    );
  }

  async list(memorialId: string): Promise<HomeVisitRecord[]> {
    try {
      const rows = await this.db.query<HomeVisitRecord>(this.table(), {
        KeyConditionExpression: 'memorialId = :mid',
        ExpressionAttributeValues: { ':mid': memorialId },
      });
      return rows.sort((a, b) => {
        const d = b.visitDate.localeCompare(a.visitDate);
        if (d !== 0) return d;
        return b.createdAt.localeCompare(a.createdAt);
      });
    } catch (err) {
      if (isMissingTable(err)) {
        this.logger.warn('KalvettuHomeVisits table missing — returning empty list');
        return [];
      }
      throw err;
    }
  }

  async get(memorialId: string, visitId: string): Promise<HomeVisitRecord> {
    try {
      const row = await this.db.get<HomeVisitRecord>(this.table(), {
        memorialId,
        visitId,
      });
      if (!row) throw new NotFoundException('Visit not found');
      return row;
    } catch (err) {
      if (isMissingTable(err)) throw this.missingTableError();
      throw err;
    }
  }

  async create(
    memorialId: string,
    dto: CreateHomeVisitDto,
    createdByEmail?: string,
  ): Promise<HomeVisitRecord> {
    const visitorNames = dto.visitorNames.replace(/\s+/g, ' ').trim();
    if (!visitorNames) {
      throw new BadRequestException('Please enter who visited');
    }
    const now = isoNow();
    const record: HomeVisitRecord = {
      memorialId,
      visitId: newId(),
      visitorNames,
      visitDate: dto.visitDate,
      note: dto.note?.trim() || undefined,
      visitorEmail: dto.visitorEmail?.trim().toLowerCase() || undefined,
      visitedHome: dto.visitedHome !== false,
      sharedFood: Boolean(dto.sharedFood),
      photoUrls: [],
      createdByEmail,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.db.put(this.table(), record);
      return record;
    } catch (err) {
      if (isMissingTable(err)) throw this.missingTableError();
      throw err;
    }
  }

  async update(
    memorialId: string,
    visitId: string,
    dto: UpdateHomeVisitDto,
  ): Promise<HomeVisitRecord> {
    const existing = await this.get(memorialId, visitId);
    const visitorNames = dto.visitorNames?.replace(/\s+/g, ' ').trim();
    if (dto.visitorNames !== undefined && !visitorNames) {
      throw new BadRequestException('Please enter who visited');
    }
    const updated: HomeVisitRecord = {
      ...existing,
      ...omitUndefined({
        visitorNames: visitorNames ?? undefined,
        visitDate: dto.visitDate,
        note: dto.note?.trim() || undefined,
        visitorEmail: dto.visitorEmail?.trim().toLowerCase() || undefined,
        visitedHome: dto.visitedHome,
        sharedFood: dto.sharedFood,
      }),
      updatedAt: isoNow(),
    };
    if (dto.note === '') updated.note = undefined;
    if (dto.visitorEmail === '') updated.visitorEmail = undefined;
    if (dto.visitedHome === false) updated.visitedHome = false;
    if (dto.visitedHome === true) updated.visitedHome = true;
    if (dto.sharedFood === true) updated.sharedFood = true;
    if (dto.sharedFood === false) updated.sharedFood = false;
    await this.db.put(this.table(), updated);
    return updated;
  }

  async remove(memorialId: string, visitId: string) {
    await this.get(memorialId, visitId);
    await this.db.delete(this.table(), { memorialId, visitId });
    return { success: true as const };
  }

  async addPhoto(memorialId: string, visitId: string, fileKey: string) {
    const visit = await this.get(memorialId, visitId);
    const stored = `${S3_PHOTO_PREFIX}${fileKey}`;
    const existing = visit.photoUrls ?? [];
    if (existing.includes(stored)) return visit;
    if (existing.length >= MAX_HOME_VISIT_PHOTOS) {
      throw new BadRequestException(
        `Each visit can have at most ${MAX_HOME_VISIT_PHOTOS} photos`,
      );
    }
    visit.photoUrls = [...existing, stored];
    visit.updatedAt = isoNow();
    await this.db.put(this.table(), visit);
    return visit;
  }

  async removePhoto(memorialId: string, visitId: string, fileKey: string) {
    const visit = await this.get(memorialId, visitId);
    const stored = fileKey.startsWith(S3_PHOTO_PREFIX)
      ? fileKey
      : `${S3_PHOTO_PREFIX}${fileKey}`;
    const next = (visit.photoUrls ?? []).filter((x) => x !== stored);
    if (next.length === (visit.photoUrls ?? []).length) {
      throw new NotFoundException('Photo not found');
    }
    visit.photoUrls = next;
    visit.updatedAt = isoNow();
    await this.db.put(this.table(), visit);
    return visit;
  }

  async markThanksSent(
    memorialId: string,
    visitId: string,
    toEmail: string,
    template: HomeVisitRecord['thanksTemplate'],
  ) {
    const visit = await this.get(memorialId, visitId);
    visit.thanksSentAt = isoNow();
    visit.thanksSentTo = toEmail.trim().toLowerCase();
    visit.thanksTemplate = template;
    visit.updatedAt = isoNow();
    await this.db.put(this.table(), visit);
    return visit;
  }
}