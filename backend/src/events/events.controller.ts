import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProfilesService } from '../profiles/profiles.service';
import { EventsService } from './events.service';
import { toMemorialEvent } from '../common/memorial-mapper';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { RSVPDto } from './dto/rsvp.dto';
import { SendReminderDto } from './dto/send-reminder.dto';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { SesService } from '../ses/ses.service';
import { HistoryService } from '../history/history.service';

@Controller('memorials/:memorialId/events')
export class EventsController {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly events: EventsService,
    private readonly ses: SesService,
    private readonly history: HistoryService,
  ) {}

  private async assertPublicMemorial(memorialId: string) {
    const profile = await this.profiles.findById(memorialId);
    const level = profile?.privacyLevel ?? 'public';
    if (!profile || level !== 'public') throw new NotFoundException('Memorial not found');
    return profile;
  }

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    await this.assertPublicMemorial(memorialId);
    const rows = await this.events.list(memorialId);
    return rows.map(toMemorialEvent);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const rows = await this.events.list(memorialId);
    return rows.map(toMemorialEvent);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateEventDto,
  ) {
    const row = await this.events.create(
      memorialId,
      user.email ?? user.sub,
      dto,
    );
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'memorial',
      entityId: row.eventId,
      summary: `Created event ${row.title}`,
    });
    return toMemorialEvent(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Patch(':eventId')
  async update(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: UpdateEventDto,
  ) {
    const row = await this.events.update(memorialId, eventId, dto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: row.eventId,
      summary: `Updated event ${row.title}`,
    });
    return toMemorialEvent(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Delete(':eventId')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
  ) {
    await this.events.remove(memorialId, eventId);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'memorial',
      entityId: eventId,
      summary: `Deleted event ${eventId}`,
    });
    return { success: true };
  }

  @Post(':eventId/rsvp')
  async rsvp(
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: RSVPDto,
  ) {
    await this.assertPublicMemorial(memorialId);
    const row = await this.events.rsvp(memorialId, eventId, dto);
    await this.history.record({
      memorialId,
      actorEmail: dto.email,
      action: 'update',
      entity: 'memorial',
      entityId: eventId,
      summary: `RSVP ${dto.status} for ${row.title}`,
    });
    return toMemorialEvent(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':eventId/send-reminder')
  async sendReminder(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: SendReminderDto,
  ) {
    const profile = await this.profiles.findById(memorialId);
    if (!profile) throw new NotFoundException('Memorial not found');
    const event = await this.events.get(memorialId, eventId);

    const unique = this.events.reminderRecipients(
      event,
      [...(dto.recipients ?? []), ...(user.email ? [user.email] : [])],
    );

    for (const email of unique) {
      await this.ses.sendEventReminderEmail(
        email,
        profile.fullName,
        event.title,
        event.date,
        event.location,
        dto.note ?? event.reminderNote,
      );
    }

    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: eventId,
      summary: `Sent event reminder to ${unique.length} recipient(s)` ,
    });

    return { success: true, sent: unique.length };
  }
}
