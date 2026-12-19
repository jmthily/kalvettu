import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { MediaService } from './media.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ContributorGuard } from '../common/guards/contributor.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { toMediaDto } from '../common/memorial-mapper';
import {
  GlobalConfirmUploadDto,
  GlobalPresignUploadDto,
} from './dto/media.dto';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

/** MVP media upload routes — memorialId in request body. */
@Controller('media')
export class MediaUploadController {
  constructor(
    private readonly media: MediaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertGalleryWrite(
    memorialId: string,
    mediaType: string,
    fileSize?: number,
  ) {
    const items = await this.media.list(memorialId);
    const currentGalleryCount = items.filter((m) => m.mediaType === 'photo')
      .length;
    await this.entitlements.requireGalleryUpload(
      memorialId,
      mediaType,
      currentGalleryCount,
      fileSize,
    );
  }

  @UseGuards(AdminAuthGuard, ContributorGuard)
  @RequirePermission('media')
  @Post('presigned-url')
  async presign(@Body() dto: GlobalPresignUploadDto) {
    const { memorialId, ...upload } = dto;
    await this.assertGalleryWrite(memorialId, upload.mediaType, upload.fileSize);
    return this.media.presignUpload(memorialId, upload);
  }

  @UseGuards(AdminAuthGuard, ContributorGuard)
  @RequirePermission('media')
  @Post('complete-upload')
  async complete(
    @Body() dto: GlobalConfirmUploadDto,
    @CurrentUser() user: AuthUserPayload,
  ) {
    const { memorialId, ...confirm } = dto;
    await this.assertGalleryWrite(
      memorialId,
      confirm.mediaType,
      confirm.fileSize,
    );
    const record = await this.media.confirmUpload(
      memorialId,
      user.sub,
      confirm,
    );
    return toMediaDto(record);
  }
}
