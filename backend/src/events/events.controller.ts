import {
  BadRequestException,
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
import type { MemorialEventDto, MemorialEventPhotoDto } from '../common/memorial-mapper';
import type { MemorialEventRecord } from '../common/types';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { RSVPDto } from './dto/rsvp.dto';
import { VenueSignInDto } from './dto/venue-signin.dto';
import { SendReminderDto } from './dto/send-reminder.dto';
import {
  EventPhotoConfirmDto,
  EventPhotoPresignDto,
  EventPhotoRemoveDto,
} from './dto/event-photo.dto';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { SesService } from '../ses/ses.service';
import { HistoryService } from '../history/history.service';
import { S3Service } from '../s3/s3.service';
import { newId } from '../common/utils';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

const S3_PHOTO_PREFIX = 's3:';

@Controller('memorials/:memorialId/events')
export class EventsController {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly events: EventsService,
    private readonly ses: SesService,
    private readonly history: HistoryService,
    private readonly s3: S3Service,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertPublicMemorial(memorialId: string) {
    const profile = await this.profiles.findById(memorialId);
    const level = profile?.privacyLevel ?? 'public';
    if (!profile || level !== 'public') throw new NotFoundException('Memorial not found');
    return profile;
  }

  private async resolvePhotos(event: MemorialEventRecord): Promise<MemorialEventPhotoDto[]> {
    const out: MemorialEventPhotoDto[] = [];
    for (const stored of event.photoUrls ?? []) {
      const fileKey = stored.startsWith(S3_PHOTO_PREFIX)
        ? stored.slice(S3_PHOTO_PREFIX.length)
        : stored;
      out.push({ fileKey, url: await this.s3.getReadUrl(fileKey) });
    }
    return out;
  }

  private async toEventResponse(
    event: MemorialEventRecord,
    includePrivate = true,
  ): Promise<MemorialEventDto> {
    return toMemorialEvent(event, await this.resolvePhotos(event), includePrivate);
  }

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    await this.assertPublicMemorial(memorialId);
    const ent = await this.entitlements.getEffectiveEntitlementsById(memorialId);
    if (
      !ent.features.includes('events') &&
      !ent.features.includes('day31Invitation') &&
      !ent.features.includes('anniversaryInvitation')
    ) {
      return [];
    }
    const rows = await this.events.list(memorialId);
    return Promise.all(rows.map((row) => this.toEventResponse(row, false)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const rows = await this.events.list(memorialId);
    return Promise.all(rows.map((row) => this.toEventResponse(row)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateEventDto,
  ) {
    await this.entitlements.requireEventAccess(memorialId, dto.eventType);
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
    return this.toEventResponse(row);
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
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(
      memorialId,
      dto.eventType ?? existing.eventType,
    );
    const row = await this.events.update(memorialId, eventId, dto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: row.eventId,
      summary: `Updated event ${row.title}`,
    });
    return this.toEventResponse(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Delete(':eventId')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
  ) {
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(memorialId, existing.eventType);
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

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':eventId/photos/presign')
  async presignPhoto(
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: EventPhotoPresignDto,
  ) {
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(memorialId, existing.eventType);
    this.s3.validateUpload('photo', dto.contentType, dto.fileSize);
    const photoId = newId();
    const fileKey = this.s3.buildEventPhotoKey(
      memorialId,
      eventId,
      photoId,
      dto.fileExtension.replace(/^\./, ''),
    );
    const uploadUrl = await this.s3.getUploadUrl(fileKey, dto.contentType);
    return { fileKey, uploadUrl };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':eventId/photos/confirm')
  async confirmPhoto(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: EventPhotoConfirmDto,
  ) {
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(memorialId, existing.eventType);
    const expectedPrefix = `profiles/${memorialId}/events/${eventId}/photos/`;
    if (!dto.fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid event photo key');
    }
    const row = await this.events.addPhoto(memorialId, eventId, dto.fileKey);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: eventId,
      summary: `Added photo to event ${row.title}`,
    });
    return this.toEventResponse(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':eventId/photos/remove')
  async removePhoto(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: EventPhotoRemoveDto,
  ) {
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(memorialId, existing.eventType);
    const expectedPrefix = `profiles/${memorialId}/events/${eventId}/photos/`;
    const key = dto.fileKey.startsWith(S3_PHOTO_PREFIX)
      ? dto.fileKey.slice(S3_PHOTO_PREFIX.length)
      : dto.fileKey;
    if (!key.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid event photo key');
    }
    const row = await this.events.removePhoto(memorialId, eventId, key);
    try {
      await this.s3.deleteObject(key);
    } catch {
      // Keep DB consistent even if S3 delete fails.
    }
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: eventId,
      summary: `Removed photo from event ${row.title}`,
    });
    return this.toEventResponse(row);
  }

  @Post(':eventId/rsvp')
  async rsvp(
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: RSVPDto,
  ) {
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(memorialId, existing.eventType);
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
    return this.toEventResponse(row, false);
  }

  @Post(':eventId/venue-signin')
  async venueSignIn(
    @Param('memorialId') memorialId: string,
    @Param('eventId') eventId: string,
    @Body() dto: VenueSignInDto,
  ) {
    await this.entitlements.requireFeature(memorialId, 'venueSignIn');
    await this.assertPublicMemorial(memorialId);
    const { event, record } = await this.events.venueSignIn(
      memorialId,
      eventId,
      dto,
    );
    await this.history.record({
      memorialId,
      actorEmail: record.email ?? record.name,
      action: 'update',
      entity: 'memorial',
      entityId: eventId,
      summary: `Venue sign-in: ${record.name} (known to ${record.knownTo}) for ${event.title}`,
    });
    return { success: true, signIn: record };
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
    const existing = await this.events.get(memorialId, eventId);
    await this.entitlements.requireEventAccess(memorialId, existing.eventType);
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
      summary: `Sent event reminder to ${unique.length} recipient(s)`,
    });

    return { success: true, sent: unique.length };
  }
}
