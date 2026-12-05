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
import type { MemorialEventRecord, RSVPRecord } from '../common/types';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { RSVPDto } from './dto/rsvp.dto';

export const MAX_EVENT_PHOTOS = 8;
const S3_PHOTO_PREFIX = 's3:';

function isMissingTable(err: unknown): boolean {
  const name = (err as { name?: string })?.name ?? '';
  const msg = err instanceof Error ? err.message : String(err);
  return name === 'ResourceNotFoundException' || /Requested resource not found/i.test(msg);
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
  ) {}

  private table() {
    return this.config.get<string>('dynamodb.events') ?? 'KalvettuEvents';
  }

  private missingTableError() {
    return new ServiceUnavailableException(
      'KalvettuEvents table is missing. Create it with the AWS CLI (see infrastructure/dynamodb-tables.md).',
    );
  }

  async list(memorialId: string): Promise<MemorialEventRecord[]> {
    try {
      const rows = await this.db.query<MemorialEventRecord>(this.table(), {
        KeyConditionExpression: 'memorialId = :mid',
        ExpressionAttributeValues: { ':mid': memorialId },
      });
      return rows.sort((a, b) => {
        const d = a.date.localeCompare(b.date);
        if (d !== 0) return d;
        return a.createdAt.localeCompare(b.createdAt);
      });
    } catch (err) {
      if (isMissingTable(err)) {
        this.logger.warn('KalvettuEvents table missing — returning empty event list');
        return [];
      }
      throw err;
    }
  }

  /** Scan all events (used by auto-reminder job). */
  async listAll(): Promise<MemorialEventRecord[]> {
    try {
      return await this.db.scan<MemorialEventRecord>(this.table());
    } catch (err) {
      if (isMissingTable(err)) {
        this.logger.warn('KalvettuEvents table missing — auto-reminders skipped');
        return [];
      }
      throw err;
    }
  }

  async get(memorialId: string, eventId: string): Promise<MemorialEventRecord> {
    const row = await this.db.get<MemorialEventRecord>(this.table(), {
      memorialId,
      eventId,
    });
    if (!row) throw new NotFoundException('Event not found');
    return row;
  }

  /** Default reminder recipients: guests + important guests + attending RSVPs. */
  reminderRecipients(event: MemorialEventRecord, extra: string[] = []): string[] {
    const fromRsvps = (event.rsvps ?? [])
      .filter((r) => r.status === 'attending' || r.status === 'maybe')
      .map((r) => r.email);
    return [
      ...new Set(
        [
          ...(event.guestEmails ?? []),
          ...(event.importantGuestEmails ?? []),
          ...fromRsvps,
          ...extra,
        ]
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
  }

  async create(memorialId: string, userEmail: string, dto: CreateEventDto) {
    const now = isoNow();
    const event: MemorialEventRecord = {
      memorialId,
      eventId: newId(),
      title: dto.title.trim(),
      eventType: dto.eventType,
      description: dto.description?.trim() || undefined,
      date: dto.date,
      startTime: dto.startTime,
      endTime: dto.endTime,
      location: dto.location?.trim() || undefined,
      reminderNote: dto.reminderNote?.trim() || undefined,
      guestEmails: [...new Set((dto.guestEmails ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean))],
      importantGuestEmails: [
        ...new Set((dto.importantGuestEmails ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean)),
      ],
      rsvps: [],
      autoRemindersEnabled: dto.autoRemindersEnabled !== false,
      remindersSent: {},
      photoUrls: [],
      createdByEmail: userEmail,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.db.put(this.table(), event);
    } catch (err) {
      if (isMissingTable(err)) throw this.missingTableError();
      throw err;
    }
    return event;
  }

  async update(memorialId: string, eventId: string, dto: UpdateEventDto) {
    const existing = await this.get(memorialId, eventId);
    const updated: MemorialEventRecord = {
      ...existing,
      ...omitUndefined({
        title: dto.title?.trim(),
        eventType: dto.eventType,
        date: dto.date,
        startTime: dto.startTime,
        endTime: dto.endTime,
        location: dto.location?.trim(),
        description: dto.description?.trim(),
        reminderNote: dto.reminderNote?.trim(),
        guestEmails: dto.guestEmails
          ? [...new Set(dto.guestEmails.map((x) => x.trim().toLowerCase()).filter(Boolean))]
          : undefined,
        importantGuestEmails: dto.importantGuestEmails
          ? [...new Set(dto.importantGuestEmails.map((x) => x.trim().toLowerCase()).filter(Boolean))]
          : undefined,
        autoRemindersEnabled: dto.autoRemindersEnabled,
      }),
      updatedAt: isoNow(),
    };
    // If the event date changed, clear prior auto-reminder markers so they can re-send.
    if (dto.date && dto.date !== existing.date) {
      updated.remindersSent = {};
    }
    await this.db.put(this.table(), updated);
    return updated;
  }

  async markReminderSent(
    memorialId: string,
    eventId: string,
    kind: 'day7' | 'day1',
  ): Promise<MemorialEventRecord> {
    const event = await this.get(memorialId, eventId);
    event.remindersSent = { ...(event.remindersSent ?? {}), [kind]: isoNow() };
    event.updatedAt = isoNow();
    await this.db.put(this.table(), event);
    return event;
  }

  async remove(memorialId: string, eventId: string) {
    await this.get(memorialId, eventId);
    await this.db.delete(this.table(), { memorialId, eventId });
    return { success: true };
  }

  async addPhoto(memorialId: string, eventId: string, fileKey: string) {
    const event = await this.get(memorialId, eventId);
    const stored = `${S3_PHOTO_PREFIX}${fileKey}`;
    const existing = event.photoUrls ?? [];
    if (existing.includes(stored)) return event;
    if (existing.length >= MAX_EVENT_PHOTOS) {
      throw new BadRequestException(`Each event can have at most ${MAX_EVENT_PHOTOS} photos`);
    }
    event.photoUrls = [...existing, stored];
    event.updatedAt = isoNow();
    await this.db.put(this.table(), event);
    return event;
  }

  async removePhoto(memorialId: string, eventId: string, fileKey: string) {
    const event = await this.get(memorialId, eventId);
    const stored = fileKey.startsWith(S3_PHOTO_PREFIX) ? fileKey : `${S3_PHOTO_PREFIX}${fileKey}`;
    const next = (event.photoUrls ?? []).filter((x) => x !== stored);
    if (next.length === (event.photoUrls ?? []).length) {
      throw new NotFoundException('Event photo not found');
    }
    event.photoUrls = next;
    event.updatedAt = isoNow();
    await this.db.put(this.table(), event);
    return event;
  }

  async rsvp(memorialId: string, eventId: string, dto: RSVPDto) {
    const event = await this.get(memorialId, eventId);
    const email = dto.email.trim().toLowerCase();
    const next: RSVPRecord = {
      email,
      name: dto.name?.trim() || undefined,
      phone: dto.phone?.trim() || undefined,
      status: dto.status,
      guestCount: dto.guestCount,
      note: dto.note?.trim() || undefined,
      isImportant: event.importantGuestEmails?.includes(email) ?? false,
      respondedAt: isoNow(),
    };
    const list = [...(event.rsvps ?? [])];
    const idx = list.findIndex((x) => x.email === email);
    if (idx >= 0) list[idx] = { ...list[idx], ...next };
    else list.push(next);
    event.rsvps = list;
    event.updatedAt = isoNow();
    await this.db.put(this.table(), event);
    return event;
  }
}
