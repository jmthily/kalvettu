import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MediaService } from './media.service';
import { MediaAccessService } from './media-access.service';
import { HistoryService } from '../history/history.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { OptionalAuthGuard } from '../auth/optional-auth.guard';
import { ContributorGuard } from '../common/guards/contributor.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { ApproveMediaDto, ConfirmUploadDto, PresignUploadDto } from './dto/media.dto';
import {
  RequestMediaAccessDto,
  UpdateMediaAccessDto,
  UpdateMediaVisibilityDto,
} from './dto/media-access.dto';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

@Controller('profiles/:profileId/media')
@RequirePermission('media')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly mediaAccess: MediaAccessService,
    private readonly history: HistoryService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertGalleryWrite(
    profileId: string,
    mediaType: string,
    fileSize?: number,
  ) {
    const items = await this.media.list(profileId);
    const currentGalleryCount = items.filter((m) => m.mediaType === 'photo')
      .length;
    await this.entitlements.requireGalleryUpload(
      profileId,
      mediaType,
      currentGalleryCount,
      fileSize,
    );
  }

  @Get('public/status')
  publicStatus(@Param('profileId') profileId: string) {
    return this.mediaAccess.publicStatus(profileId);
  }

  @UseGuards(OptionalAuthGuard)
  @Get('public')
  listPublic(
    @Param('profileId') profileId: string,
    @Query('accessToken') accessToken?: string,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    return this.mediaAccess.listPublicMedia(profileId, accessToken, user);
  }

  @Get('public/book')
  listBook(@Param('profileId') profileId: string) {
    return this.mediaAccess.listBookMedia(profileId);
  }

  @Post('access/request')
  requestAccess(
    @Param('profileId') profileId: string,
    @Body() dto: RequestMediaAccessDto,
  ) {
    return this.mediaAccess.requestAccess(profileId, dto);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get('access')
  listAccess(@Param('profileId') profileId: string) {
    return this.mediaAccess.listRequests(profileId);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Patch('access')
  async updateAccess(
    @CurrentUser() user: AuthUserPayload,
    @Param('profileId') profileId: string,
    @Body() dto: UpdateMediaAccessDto,
  ) {
    const item = await this.mediaAccess.updateRequest(
      profileId,
      dto,
      user.email ?? user.sub,
    );
    const actorEmail = user.email ?? user.sub;
    const who = item.linkedPersonName
      ? `${item.email} (${item.linkedPersonName})`
      : item.email;
    const summary =
      dto.status === 'approved'
        ? `Granted media access to ${who}`
        : dto.status === 'denied'
          ? `Declined media access for ${who}`
          : `Linked media request for ${who}`;
    await this.history.record({
      memorialId: profileId,
      actorEmail,
      action:
        dto.status === 'approved'
          ? 'approve'
          : dto.status === 'denied'
            ? 'decline'
            : 'update',
      entity: 'media',
      entityId: item.mediaId,
      summary,
    });
    return item;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Patch('visibility')
  async updateVisibility(
    @CurrentUser() user: AuthUserPayload,
    @Param('profileId') profileId: string,
    @Body() dto: UpdateMediaVisibilityDto,
  ) {
    const profile = await this.mediaAccess.setVisibility(
      profileId,
      dto.mediaVisibility,
    );
    await this.history.record({
      memorialId: profileId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'media',
      summary: `Set media visibility to ${dto.mediaVisibility}`,
    });
    return {
      mediaVisibility:
        profile.mediaVisibility === 'public' ? 'public' : 'private',
    };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  list(@Param('profileId') profileId: string) {
    return this.media.list(profileId);
  }

  @UseGuards(AdminAuthGuard, ContributorGuard)
  @Post('presign')
  async presign(
    @Param('profileId') profileId: string,
    @Body() dto: PresignUploadDto,
  ) {
    await this.assertGalleryWrite(profileId, dto.mediaType, dto.fileSize);
    return this.media.presignUpload(profileId, dto);
  }

  @UseGuards(AdminAuthGuard, ContributorGuard)
  @Post('confirm')
  async confirm(
    @Param('profileId') profileId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: ConfirmUploadDto,
  ) {
    await this.assertGalleryWrite(profileId, dto.mediaType, dto.fileSize);
    const item = await this.media.confirmUpload(profileId, user.sub, dto);
    await this.history.record({
      memorialId: profileId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'media',
      entityId: dto.mediaId,
      summary: `Uploaded ${dto.mediaType}${dto.caption ? ` (${dto.caption})` : ''}`,
    });
    return item;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Patch(':mediaId/approve')
  async approve(
    @CurrentUser() user: AuthUserPayload,
    @Param('profileId') profileId: string,
    @Param('mediaId') mediaId: string,
    @Body() dto: ApproveMediaDto,
  ) {
    const item = await this.media.setApproved(profileId, mediaId, dto.approved);
    await this.history.record({
      memorialId: profileId,
      actorEmail: user.email ?? user.sub,
      action: 'approve',
      entity: 'media',
      entityId: mediaId,
      summary: `${dto.approved ? 'Approved' : 'Unapproved'} media ${mediaId}`,
    });
    return item;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post('dedupe')
  async dedupe(
    @CurrentUser() user: AuthUserPayload,
    @Param('profileId') profileId: string,
  ) {
    const result = await this.media.dedupe(profileId);
    await this.history.record({
      memorialId: profileId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'media',
      summary: `Removed ${result.removed} duplicate media item(s)`,
    });
    return result;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Delete(':mediaId')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('profileId') profileId: string,
    @Param('mediaId') mediaId: string,
  ) {
    await this.media.delete(profileId, mediaId);
    await this.history.record({
      memorialId: profileId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'media',
      entityId: mediaId,
      summary: `Deleted media ${mediaId}`,
    });
    return { success: true };
  }
}
