import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { isoNow, newId, omitUndefined } from '../common/utils';
import type { MemorialEventRecord, RSVPRecord, VenueSignInRecord } from '../common/types';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { RSVPDto } from './dto/rsvp.dto';
import { VenueSignInDto } from './dto/venue-signin.dto';

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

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
      venueSignInEnabled: Boolean(dto.venueSignInEnabled),
      venueSignInToken: dto.venueSignInEnabled ? newId() : undefined,
      venueLat: dto.venueLat,
      venueLng: dto.venueLng,
      venueRadiusMeters: dto.venueRadiusMeters ?? 300,
      venueKnownToOptions: [
        ...new Set((dto.venueKnownToOptions ?? []).map((x) => x.trim()).filter(Boolean)),
      ],
      venueSignIns: [],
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
        venueSignInEnabled: dto.venueSignInEnabled,
        venueLat: dto.venueLat,
        venueLng: dto.venueLng,
        venueRadiusMeters: dto.venueRadiusMeters,
        venueKnownToOptions: dto.venueKnownToOptions
          ? [...new Set(dto.venueKnownToOptions.map((x) => x.trim()).filter(Boolean))]
          : undefined,
      }),
      updatedAt: isoNow(),
    };
    if (updated.venueSignInEnabled && !updated.venueSignInToken) {
      updated.venueSignInToken = newId();
    }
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

  async venueSignIn(memorialId: string, eventId: string, dto: VenueSignInDto) {
    const event = await this.get(memorialId, eventId);
    if (!event.venueSignInEnabled || !event.venueSignInToken) {
      throw new ForbiddenException('Venue sign-in is not enabled for this event.');
    }
    if (dto.token.trim() !== event.venueSignInToken) {
      throw new ForbiddenException('Invalid venue QR code. Please scan the QR code displayed at the venue.');
    }

    let distanceMeters: number | undefined;
    if (typeof event.venueLat === 'number' && typeof event.venueLng === 'number') {
      if (typeof dto.lat !== 'number' || typeof dto.lng !== 'number') {
        throw new BadRequestException(
          'Location access is required to verify you are at the event venue.',
        );
      }
      distanceMeters = Math.round(
        haversineMeters(event.venueLat, event.venueLng, dto.lat, dto.lng),
      );
      const allowedRadius = event.venueRadiusMeters ?? 300;
      if (distanceMeters > allowedRadius) {
        throw new ForbiddenException(
          `You appear to be outside the event venue (${distanceMeters}m away; allowed within ${allowedRadius}m). This QR code only works at the venue.`,
        );
      }
    }

    const record: VenueSignInRecord = {
      signInId: newId(),
      name: dto.name.trim(),
      knownTo: dto.knownTo.trim(),
      email: dto.email?.trim().toLowerCase() || undefined,
      address: dto.address?.trim() || undefined,
      phone: dto.phone?.trim() || undefined,
      signedInAt: isoNow(),
      distanceMeters,
    };

    event.venueSignIns = [...(event.venueSignIns ?? []), record];
    event.updatedAt = isoNow();
    await this.db.put(this.table(), event);
    return { event, record };
  }
}
