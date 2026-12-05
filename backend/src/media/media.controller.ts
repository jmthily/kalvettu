import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { MediaService } from './media.service';
import { HistoryService } from '../history/history.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ContributorGuard } from '../common/guards/contributor.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { ApproveMediaDto, ConfirmUploadDto, PresignUploadDto } from './dto/media.dto';

@Controller('profiles/:profileId/media')
@RequirePermission('media')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly history: HistoryService,
  ) {}

  @Get('public')
  listPublic(@Param('profileId') profileId: string) {
    return this.media.list(profileId, true);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  list(@Param('profileId') profileId: string) {
    return this.media.list(profileId);
  }

  @UseGuards(AdminAuthGuard, ContributorGuard)
  @Post('presign')
  presign(@Param('profileId') profileId: string, @Body() dto: PresignUploadDto) {
    return this.media.presignUpload(profileId, dto);
  }

  @UseGuards(AdminAuthGuard, ContributorGuard)
  @Post('confirm')
  async confirm(
    @Param('profileId') profileId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: ConfirmUploadDto,
  ) {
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
