import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { StoriesService } from '../stories/stories.service';
import { ProfilesService } from '../profiles/profiles.service';
import { S3Service } from '../s3/s3.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { OptionalAuthGuard } from '../auth/optional-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload, StoryRecord } from '../common/types';
import { toTribute } from '../common/memorial-mapper';
import { resolveS3Content, normalizeTributeHtmlForStorage } from '../common/content-media.util';
import { newId } from '../common/utils';
import {
  CreateTributeDto,
  ReorderTributesDto,
  TributeActionDto,
  UpdateTributeDto,
} from './dto/tribute.dto';
import {
  TributeImageConfirmDto,
  TributeImagePresignDto,
} from './dto/tribute-image.dto';

@Controller('memorials/:memorialId/tributes')
export class MemorialTributesController {
  constructor(
    private readonly stories: StoriesService,
    private readonly profiles: ProfilesService,
    private readonly s3: S3Service,
  ) {}

  private async assertPublicMemorial(memorialId: string) {
    const profile = await this.profiles.findById(memorialId);
    const level = profile?.privacyLevel ?? 'public';
    if (!profile || level !== 'public') {
      throw new NotFoundException('Memorial not found');
    }
    return profile;
  }

  private async toTributeResolved(story: StoryRecord) {
    const tribute = toTribute(story);
    tribute.message = await resolveS3Content(story.content, (key) =>
      this.s3.getReadUrl(key),
    );
    return tribute;
  }

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    const tributes = await this.stories.listTributes(memorialId, true);
    return Promise.all(tributes.map((t) => this.toTributeResolved(t)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const tributes = await this.stories.listTributes(memorialId);
    return Promise.all(tributes.map((t) => this.toTributeResolved(t)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Put('reorder')
  async reorder(
    @Param('memorialId') memorialId: string,
    @Body() dto: ReorderTributesDto,
  ) {
    await this.stories.reorderTributes(memorialId, dto.tributeIds);
    const tributes = await this.stories.listTributes(memorialId);
    return Promise.all(tributes.map((t) => this.toTributeResolved(t)));
  }

  @Post('upload/presign')
  async presignImage(
    @Param('memorialId') memorialId: string,
    @Body() dto: TributeImagePresignDto,
  ) {
    await this.assertPublicMemorial(memorialId);
    this.s3.validateUpload('photo', dto.contentType, dto.fileSize);
    const mediaId = newId();
    const fileKey = this.s3.buildTributeUploadKey(
      memorialId,
      mediaId,
      dto.fileExtension,
    );
    const uploadUrl = await this.s3.getUploadUrl(fileKey, dto.contentType);
    return { fileKey, uploadUrl };
  }

  @Post('upload/confirm')
  async confirmImage(
    @Param('memorialId') memorialId: string,
    @Body() dto: TributeImageConfirmDto,
  ) {
    await this.assertPublicMemorial(memorialId);
    const expectedPrefix = `profiles/${memorialId}/tribute-uploads/`;
    if (!dto.fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid image key');
    }
    const imageUrl = await this.s3.getReadUrl(dto.fileKey);
    return { fileKey: dto.fileKey, imageUrl };
  }

  @UseGuards(OptionalAuthGuard)
  @Post()
  async createPublic(
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateTributeDto,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    const story = await this.stories.create(
      memorialId,
      user?.sub,
      {
        storyType: 'tribute',
        content: dto.message,
        contributorName: dto.name,
        contributorRelationship: dto.relationship,
        contributorLocation: dto.location,
        privacyLevel: 'public',
      },
      false,
    );
    return this.toTributeResolved(story);
  }

  /** Admin creates a tribute — auto-approved and published immediately. */
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post('admin')
  async createAdmin(
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateTributeDto,
    @CurrentUser() user: AuthUserPayload,
  ) {
    const story = await this.stories.create(
      memorialId,
      user.sub,
      {
        storyType: 'tribute',
        content: normalizeTributeHtmlForStorage(dto.message),
        contributorName: dto.name,
        contributorRelationship: dto.relationship,
        contributorLocation: dto.location,
        privacyLevel: 'public',
      },
      true,
    );
    return this.toTributeResolved(story);
  }
}

@Controller('tributes')
export class TributesActionController {
  constructor(
    private readonly stories: StoriesService,
    private readonly s3: S3Service,
  ) {}

  private async toTributeResolved(story: StoryRecord) {
    const tribute = toTribute(story);
    tribute.message = await resolveS3Content(story.content, (key) =>
      this.s3.getReadUrl(key),
    );
    return tribute;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Patch(':tributeId')
  async update(
    @Param('tributeId') tributeId: string,
    @Body() dto: UpdateTributeDto,
  ) {
    const message =
      dto.message != null
        ? normalizeTributeHtmlForStorage(dto.message)
        : undefined;
    const story = await this.stories.updateTribute(dto.memorialId, tributeId, {
      name: dto.name,
      relationship: dto.relationship,
      location: dto.location,
      message,
    });
    return this.toTributeResolved(story);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post(':tributeId/approve')
  async approve(
    @Param('tributeId') tributeId: string,
    @Body() dto: TributeActionDto,
  ) {
    const story = await this.stories.setApproved(
      dto.memorialId,
      tributeId,
      true,
    );
    return this.toTributeResolved(story);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post(':tributeId/reject')
  async reject(
    @Param('tributeId') tributeId: string,
    @Body() dto: TributeActionDto,
  ) {
    await this.stories.delete(dto.memorialId, tributeId);
    return { success: true };
  }
}
