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
import { HistoryService } from '../history/history.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { OptionalAuthGuard } from '../auth/optional-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload, StoryRecord } from '../common/types';
import { toTribute } from '../common/memorial-mapper';
import { resolveS3Content, normalizeTributeHtmlForStorage } from '../common/content-media.util';
import { newId } from '../common/utils';
import {
  CreateTributeDto,
  ReactTributeDto,
  ReorderTributesDto,
  TributeActionDto,
  UpdateTributeDto,
} from './dto/tribute.dto';
import {
  TributeImageConfirmDto,
  TributeImagePresignDto,
} from './dto/tribute-image.dto';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

const MAX_TRIBUTE_IMAGES = 3;
const MAX_TRIBUTE_AV = 2;

function assertTributeMediaLimits(message: string) {
  const images = (message.match(/<img\b[^>]*>/gi) ?? []).length;
  if (images > MAX_TRIBUTE_IMAGES) {
    throw new BadRequestException(
      `A memory may include at most ${MAX_TRIBUTE_IMAGES} images`,
    );
  }
  const clips = (message.match(/<(audio|video)\b[^>]*>/gi) ?? []).length;
  if (clips > MAX_TRIBUTE_AV) {
    throw new BadRequestException(
      `A memory may include at most ${MAX_TRIBUTE_AV} voice or video recordings`,
    );
  }
}

@Controller('memorials/:memorialId/tributes')
export class MemorialTributesController {
  constructor(
    private readonly stories: StoriesService,
    private readonly profiles: ProfilesService,
    private readonly s3: S3Service,
    private readonly history: HistoryService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertPublicMemorial(memorialId: string) {
    const profile = await this.profiles.findById(memorialId);
    const level = profile?.privacyLevel ?? 'public';
    if (!profile || level !== 'public') {
      throw new NotFoundException('Memorial not found');
    }
    return profile;
  }

  /** Public memorials: anyone. Otherwise require a logged-in admin (upload only). */
  private async assertCanUploadTributeMedia(
    memorialId: string,
    user?: AuthUserPayload,
  ) {
    const profile = await this.profiles.findById(memorialId);
    if (!profile) throw new NotFoundException('Memorial not found');
    const level = profile.privacyLevel ?? 'public';
    if (level === 'public') return profile;
    if (user?.sub && user.role === 'admin') return profile;
    throw new NotFoundException('Memorial not found');
  }

  private async toTributeResolved(story: StoryRecord) {
    const tribute = toTribute(story);
    // Re-normalize first so older tributes that stored short-lived signed URLs
    // still get fresh playback links for attached voice/video.
    const stored = normalizeTributeHtmlForStorage(story.content);
    tribute.message = await resolveS3Content(stored, (key) =>
      this.s3.getReadUrl(key),
    );
    return tribute;
  }

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    const tributes = await this.stories.listTributes(memorialId, true);
    const resolved = await Promise.all(
      tributes.map((t) => this.toTributeResolved(t)),
    );
    const ent = await this.entitlements.getEffectiveEntitlementsById(memorialId);
    const allowImages = ent.limits.tributeImages > 0;
    const allowAv = ent.features.includes('tributeAudioVideo');
    if (allowImages && allowAv) return resolved;
    return resolved.map((tribute) => ({
      ...tribute,
      message: tribute.message
        ?.replace(allowImages ? /$^/ : /<img\b[^>]*>/gi, '')
        .replace(allowAv ? /$^/ : /<(audio|video)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
        .replace(allowAv ? /$^/ : /<(audio|video)\b[^>]*\/>/gi, ''),
    }));
  }

  /** Public reaction (like / prayer) on an approved tribute. */
  @Post(':tributeId/react')
  async react(
    @Param('memorialId') memorialId: string,
    @Param('tributeId') tributeId: string,
    @Body() dto: ReactTributeDto,
  ) {
    return this.stories.reactToTribute(memorialId, tributeId, dto.kind);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const tributes = await this.stories.listTributes(memorialId);
    return Promise.all(tributes.map((t) => this.toTributeResolved(t)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Put('reorder')
  async reorder(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: ReorderTributesDto,
  ) {
    await this.stories.reorderTributes(memorialId, dto.tributeIds);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'reorder',
      entity: 'tribute',
      summary: 'Reordered tributes',
    });
    const tributes = await this.stories.listTributes(memorialId);
    return Promise.all(tributes.map((t) => this.toTributeResolved(t)));
  }

  @UseGuards(OptionalAuthGuard)
  @Post('upload/presign')
  async presignImage(
    @Param('memorialId') memorialId: string,
    @Body() dto: TributeImagePresignDto,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    await this.assertCanUploadTributeMedia(memorialId, user);
    const inferredType = this.s3.resolveMediaType(
      dto.mediaType,
      dto.contentType.split(';')[0].trim().toLowerCase(),
    );
    await this.entitlements.requireTributeUpload(memorialId, inferredType);
    // Strip codec params so S3 signature Content-Type matches the browser PUT.
    const contentType = dto.contentType.split(';')[0].trim().toLowerCase();
    // Always derive from MIME when possible so voice/video are never rejected as photo.
    const mediaType = this.s3.validateUpload(
      this.s3.resolveMediaType(dto.mediaType, contentType),
      contentType,
      dto.fileSize,
    );
    const mediaId = newId();
    const ext = (dto.fileExtension || 'webm').replace(/^\./, '').toLowerCase();
    const fileKey = this.s3.buildTributeUploadKey(memorialId, mediaId, ext);
    const uploadUrl = await this.s3.getUploadUrl(fileKey, contentType);
    return { fileKey, uploadUrl, mediaType };
  }

  @UseGuards(OptionalAuthGuard)
  @Post('upload/confirm')
  async confirmImage(
    @Param('memorialId') memorialId: string,
    @Body() dto: TributeImageConfirmDto,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    await this.assertCanUploadTributeMedia(memorialId, user);
    const expectedPrefix = `profiles/${memorialId}/tribute-uploads/`;
    if (!dto.fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid media key');
    }
    const mediaUrl = await this.s3.getReadUrl(dto.fileKey);
    return { fileKey: dto.fileKey, imageUrl: mediaUrl, mediaUrl };
  }

  @UseGuards(OptionalAuthGuard)
  @Post()
  async createPublic(
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateTributeDto,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    assertTributeMediaLimits(dto.message);
    await this.entitlements.requireTributeContent(memorialId, dto.message);
    const story = await this.stories.create(
      memorialId,
      user?.sub,
      {
        storyType: 'tribute',
        // Persist s3: keys so public playback URLs can be refreshed on every read.
        content: normalizeTributeHtmlForStorage(dto.message),
        contributorName: dto.name,
        contributorRelationship: dto.relationship,
        contributorLocation: dto.location,
        privacyLevel: 'public',
      },
      false,
    );
    await this.history.record({
      memorialId,
      actorEmail: user?.email ?? 'public-visitor',
      action: 'create',
      entity: 'tribute',
      entityId: story.storyId,
      summary: `Tribute submitted by ${dto.name} (awaiting approval)`,
    });
    return this.toTributeResolved(story);
  }

  /** Admin creates a tribute — auto-approved and published immediately. */
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Post('admin')
  async createAdmin(
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateTributeDto,
    @CurrentUser() user: AuthUserPayload,
  ) {
    assertTributeMediaLimits(dto.message);
    await this.entitlements.requireTributeContent(memorialId, dto.message);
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
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'tribute',
      entityId: story.storyId,
      summary: `Added tribute from ${dto.name}`,
    });
    return this.toTributeResolved(story);
  }
}

@Controller('tributes')
export class TributesActionController {
  constructor(
    private readonly stories: StoriesService,
    private readonly s3: S3Service,
    private readonly history: HistoryService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async toTributeResolved(story: StoryRecord) {
    const tribute = toTribute(story);
    // Re-normalize first so older tributes that stored short-lived signed URLs
    // still get fresh playback links for attached voice/video.
    const stored = normalizeTributeHtmlForStorage(story.content);
    tribute.message = await resolveS3Content(stored, (key) =>
      this.s3.getReadUrl(key),
    );
    return tribute;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Patch(':tributeId')
  async update(
    @CurrentUser() user: AuthUserPayload,
    @Param('tributeId') tributeId: string,
    @Body() dto: UpdateTributeDto,
  ) {
    if (dto.message != null) {
      assertTributeMediaLimits(dto.message);
      await this.entitlements.requireTributeContent(dto.memorialId, dto.message);
    }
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
    await this.history.record({
      memorialId: dto.memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'tribute',
      entityId: tributeId,
      summary: `Edited tribute from ${story.contributorName ?? dto.name ?? tributeId}`,
    });
    return this.toTributeResolved(story);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Post(':tributeId/approve')
  async approve(
    @CurrentUser() user: AuthUserPayload,
    @Param('tributeId') tributeId: string,
    @Body() dto: TributeActionDto,
  ) {
    const story = await this.stories.setApproved(
      dto.memorialId,
      tributeId,
      true,
    );
    await this.history.record({
      memorialId: dto.memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'approve',
      entity: 'tribute',
      entityId: tributeId,
      summary: `Approved tribute from ${story.contributorName ?? tributeId}`,
    });
    return this.toTributeResolved(story);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Post(':tributeId/reject')
  async reject(
    @CurrentUser() user: AuthUserPayload,
    @Param('tributeId') tributeId: string,
    @Body() dto: TributeActionDto,
  ) {
    await this.stories.delete(dto.memorialId, tributeId);
    await this.history.record({
      memorialId: dto.memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'tribute',
      entityId: tributeId,
      summary: `Rejected/deleted tribute ${tributeId}`,
    });
    return { success: true };
  }
}
