import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EventsService } from './events.service';
import { ProfilesService } from '../profiles/profiles.service';
import { SesService } from '../ses/ses.service';
import { HistoryService } from '../history/history.service';
import type { MemorialEventRecord } from '../common/types';

const HOUR_MS = 60 * 60 * 1000;

function daysUntil(eventDate: string, now = new Date()): number | null {
  // Compare calendar dates in UTC to avoid timezone drift on App Runner.
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(eventDate);
  if (!m) return null;
  const eventUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((eventUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

@Injectable()
export class EventsReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventsReminderService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private readonly events: EventsService,
    private readonly profiles: ProfilesService,
    private readonly ses: SesService,
    private readonly history: HistoryService,
  ) {}

  onModuleInit() {
    // Run shortly after boot, then hourly.
    void this.tick();
    this.timer = setInterval(() => void this.tick(), HOUR_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const rows = await this.events.listAll();
      for (const event of rows) {
        await this.processEvent(event);
      }
    } catch (err) {
      this.logger.error('Auto-reminder tick failed', err instanceof Error ? err.stack : String(err));
    } finally {
      this.running = false;
    }
  }

  private async processEvent(event: MemorialEventRecord) {
    if (event.autoRemindersEnabled === false) return;
    const days = daysUntil(event.date);
    if (days === null) return;

    const kind: 'day7' | 'day1' | null =
      days === 7 && !event.remindersSent?.day7
        ? 'day7'
        : days === 1 && !event.remindersSent?.day1
          ? 'day1'
          : null;
    if (!kind) return;

    const recipients = this.events.reminderRecipients(event);
    if (recipients.length === 0) {
      // Still mark sent so we do not retry empty lists every hour.
      await this.events.markReminderSent(event.memorialId, event.eventId, kind);
      return;
    }

    const profile = await this.profiles.findById(event.memorialId);
    if (!profile) return;

    const label = kind === 'day7' ? '7 days' : '1 day';
    for (const email of recipients) {
      await this.ses.sendEventReminderEmail(
        email,
        profile.fullName,
        event.title,
        event.date,
        event.location,
        event.reminderNote ?? `Reminder: this event is in ${label}.`,
      );
    }

    await this.events.markReminderSent(event.memorialId, event.eventId, kind);
    await this.history.record({
      memorialId: event.memorialId,
      actorEmail: 'system:auto-reminder',
      action: 'update',
      entity: 'memorial',
      entityId: event.eventId,
      summary: `Auto-sent ${label}-before reminder to ${recipients.length} recipient(s)`,
    });
    this.logger.log(`Auto-reminder ${kind} for event ${event.eventId} → ${recipients.length}`);
  }
}
