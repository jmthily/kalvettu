import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProfilesService } from '../profiles/profiles.service';
import { HomeVisitsService } from './home-visits.service';
import { CreateHomeVisitDto } from './dto/create-home-visit.dto';
import { UpdateHomeVisitDto } from './dto/update-home-visit.dto';
import {
  HomeVisitPhotoConfirmDto,
  HomeVisitPhotoPresignDto,
  HomeVisitPhotoRemoveDto,
} from './dto/home-visit-photo.dto';
import { SendVisitThanksDto } from './dto/send-visit-thanks.dto';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload, HomeVisitRecord } from '../common/types';
import { S3Service } from '../s3/s3.service';
import { SesService } from '../ses/ses.service';
import { HistoryService } from '../history/history.service';
import { newId } from '../common/utils';
import { buildVoteOfThanksMessage } from './thanks-templates';

const S3_PHOTO_PREFIX = 's3:';

export type HomeVisitPhotoDto = { fileKey: string; url: string };

export type HomeVisitDto = {
  visitId: string;
  memorialId: string;
  visitorNames: string;
  visitDate: string;
  note?: string;
  visitorEmail?: string;
  visitedHome?: boolean;
  sharedFood?: boolean;
  photos: HomeVisitPhotoDto[];
  thanksSentAt?: string;
  thanksSentTo?: string;
  thanksTemplate?: HomeVisitRecord['thanksTemplate'];
  createdAt: string;
  updatedAt: string;
};

@Controller('memorials/:memorialId/home-visits')
export class HomeVisitsController {
  constructor(
    private readonly visits: HomeVisitsService,
    private readonly profiles: ProfilesService,
    private readonly s3: S3Service,
    private readonly ses: SesService,
    private readonly history: HistoryService,
  ) {}

  private async resolvePhotos(
    visit: HomeVisitRecord,
  ): Promise<HomeVisitPhotoDto[]> {
    const out: HomeVisitPhotoDto[] = [];
    for (const stored of visit.photoUrls ?? []) {
      const fileKey = stored.startsWith(S3_PHOTO_PREFIX)
        ? stored.slice(S3_PHOTO_PREFIX.length)
        : stored;
      out.push({ fileKey, url: await this.s3.getReadUrl(fileKey) });
    }
    return out;
  }

  private async toResponse(visit: HomeVisitRecord): Promise<HomeVisitDto> {
    return {
      visitId: visit.visitId,
      memorialId: visit.memorialId,
      visitorNames: visit.visitorNames,
      visitDate: visit.visitDate,
      note: visit.note,
      visitorEmail: visit.visitorEmail,
      visitedHome: visit.visitedHome !== false,
      sharedFood: Boolean(visit.sharedFood),
      photos: await this.resolvePhotos(visit),
      thanksSentAt: visit.thanksSentAt,
      thanksSentTo: visit.thanksSentTo,
      thanksTemplate: visit.thanksTemplate,
      createdAt: visit.createdAt,
      updatedAt: visit.updatedAt,
    };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const rows = await this.visits.list(memorialId);
    return Promise.all(rows.map((row) => this.toResponse(row)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateHomeVisitDto,
  ) {
    const row = await this.visits.create(
      memorialId,
      dto,
      user.email ?? user.sub,
    );
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'memorial',
      entityId: row.visitId,
      summary: `Logged home visit from ${row.visitorNames}`,
    });
    return this.toResponse(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Patch(':visitId')
  async update(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('visitId') visitId: string,
    @Body() dto: UpdateHomeVisitDto,
  ) {
    const row = await this.visits.update(memorialId, visitId, dto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: visitId,
      summary: `Updated home visit record (${visitId})`,
    });
    return this.toResponse(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Delete(':visitId')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('visitId') visitId: string,
  ) {
    await this.visits.remove(memorialId, visitId);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'memorial',
      entityId: visitId,
      summary: `Deleted home visit record (${visitId})`,
    });
    return { success: true };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':visitId/photos/presign')
  async presignPhoto(
    @Param('memorialId') memorialId: string,
    @Param('visitId') visitId: string,
    @Body() dto: HomeVisitPhotoPresignDto,
  ) {
    await this.visits.get(memorialId, visitId);
    this.s3.validateUpload('photo', dto.contentType, dto.fileSize);
    const photoId = newId();
    const fileKey = this.s3.buildHomeVisitPhotoKey(
      memorialId,
      visitId,
      photoId,
      dto.fileExtension.replace(/^\./, ''),
    );
    const uploadUrl = await this.s3.getUploadUrl(fileKey, dto.contentType);
    return { fileKey, uploadUrl };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':visitId/photos/confirm')
  async confirmPhoto(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('visitId') visitId: string,
    @Body() dto: HomeVisitPhotoConfirmDto,
  ) {
    const prefix = `profiles/${memorialId}/home-visits/${visitId}/photos/`;
    if (!dto.fileKey.startsWith(prefix)) {
      throw new BadRequestException('Invalid visit photo key');
    }
    const row = await this.visits.addPhoto(memorialId, visitId, dto.fileKey);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: visitId,
      summary: `Added photo to home visit ${visitId}`,
    });
    return this.toResponse(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':visitId/photos/remove')
  async removePhoto(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('visitId') visitId: string,
    @Body() dto: HomeVisitPhotoRemoveDto,
  ) {
    const prefix = `profiles/${memorialId}/home-visits/${visitId}/photos/`;
    const key = dto.fileKey.startsWith(S3_PHOTO_PREFIX)
      ? dto.fileKey.slice(S3_PHOTO_PREFIX.length)
      : dto.fileKey;
    if (!key.startsWith(prefix)) {
      throw new BadRequestException('Invalid visit photo key');
    }
    const row = await this.visits.removePhoto(memorialId, visitId, key);
    try {
      await this.s3.deleteObject(key);
    } catch {
      // DB is source of truth
    }
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: visitId,
      summary: `Removed photo from home visit ${visitId}`,
    });
    return this.toResponse(row);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':visitId/thanks')
  async sendThanks(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('visitId') visitId: string,
    @Body() dto: SendVisitThanksDto,
  ) {
    const profile = await this.profiles.findById(memorialId);
    const memorialName = profile?.fullName?.trim() || 'our loved one';
    const message = buildVoteOfThanksMessage({
      template: dto.template,
      memorialName,
      visitorName: dto.visitorName,
      familySignOff:
        dto.familySignOff?.trim() ||
        `The family of ${memorialName}`,
      personalNote: dto.personalNote,
    });
    await this.ses.sendVoteOfThanksEmail(
      dto.toEmail.trim().toLowerCase(),
      message.subject,
      message.text,
      message.html,
    );
    const row = await this.visits.markThanksSent(
      memorialId,
      visitId,
      dto.toEmail,
      dto.template,
    );
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: visitId,
      summary: `Sent vote of thanks (${dto.template}) to ${dto.toEmail}`,
    });
    return this.toResponse(row);
  }
}