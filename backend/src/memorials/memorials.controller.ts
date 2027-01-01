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
import { ContributorsService } from '../contributors/contributors.service';
import { S3Service } from '../s3/s3.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload, ProfileRecord } from '../common/types';
import { ADMIN_USER_SUB, AuthService } from '../auth/auth.service';
import { HistoryService } from '../history/history.service';
import { toMemorial } from '../common/memorial-mapper';
import {
  normalizeTributeHtmlForStorage,
  resolveS3Content,
} from '../common/content-media.util';
import { newId } from '../common/utils';
import { CreateMemorialDto, UpdateMemorialDto } from './dto/memorial.dto';
import { TransferMemorialOwnerDto } from './dto/transfer-memorial-owner.dto';
import {
  ProfilePhotoConfirmDto,
  ProfilePhotoPresignDto,
} from './dto/profile-photo.dto';
import {
  memorialToCreateProfile,
  memorialToUpdateProfile,
} from './memorial-mapper.util';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';
import { redactMemorialForFeatures } from '../billing/entitlements/feature-access';

const S3_PHOTO_PREFIX = 's3:';
const MAX_BIOGRAPHY_IMAGES = 12;

function countHtmlImages(html?: string): number {
  return (html?.match(/<img\b[^>]*>/gi) ?? []).length;
}

function assertBiographyMediaLimits(html?: string) {
  if (countHtmlImages(html) > MAX_BIOGRAPHY_IMAGES) {
    throw new BadRequestException(
      `Biography may include at most ${MAX_BIOGRAPHY_IMAGES} images`,
    );
  }
}

function storeBiographyHtml(html?: string): string | undefined {
  if (html === undefined) return undefined;
  assertBiographyMediaLimits(html);
  return normalizeTributeHtmlForStorage(html);
}

@Controller('memorials')
export class MemorialsController {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly contributors: ContributorsService,
    private readonly s3: S3Service,
    private readonly auth: AuthService,
    private readonly history: HistoryService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async resolveProfilePhoto(
    profile: ProfileRecord,
  ): Promise<ProfileRecord> {
    const stored = profile.profilePhotoUrl;
    if (!stored?.startsWith(S3_PHOTO_PREFIX)) return profile;
    const fileKey = stored.slice(S3_PHOTO_PREFIX.length);
    return {
      ...profile,
      profilePhotoUrl: await this.s3.getReadUrl(fileKey),
    };
  }

  private async resolveBiographyHtml(
    profile: ProfileRecord,
  ): Promise<ProfileRecord> {
    const resolve = (key: string) => this.s3.getReadUrl(key);
    const shortBio = profile.shortBio
      ? await resolveS3Content(
          normalizeTributeHtmlForStorage(profile.shortBio),
          resolve,
        )
      : profile.shortBio;
    const lifeHistory = profile.lifeHistory
      ? await resolveS3Content(
          normalizeTributeHtmlForStorage(profile.lifeHistory),
          resolve,
        )
      : profile.lifeHistory;
    return { ...profile, shortBio, lifeHistory };
  }

  private async toMemorialResponse(
    profile: ProfileRecord,
    options?: { withEntitlements?: boolean },
  ) {
    const withPhoto = await this.resolveProfilePhoto(profile);
    const memorial = toMemorial(await this.resolveBiographyHtml(withPhoto));
    if (!options?.withEntitlements) return memorial;
    try {
      const ent = await this.entitlements.getEffectiveEntitlements(profile);
      return {
        ...redactMemorialForFeatures(
          memorial as unknown as Record<string, unknown>,
          ent.features,
        ),
        features: ent.features,
        tributeImageLimit: ent.limits.tributeImages,
      };
    } catch {
      return memorial;
    }
  }

  @Get('public')
  async listPublic() {
    const profiles = await this.profiles.listAll();
    const publicMemorials = profiles
      .filter(
        (p) =>
          p.profileType === 'memorial' &&
          (p.privacyLevel ?? 'public') === 'public',
      )
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    return Promise.all(
      publicMemorials.map((p) => this.toMemorialResponse(p)),
    );
  }

  @Get('public/:slug')
  async getPublic(@Param('slug') slug: string) {
    const profile = await this.profiles.findBySlug(slug);
    // Memorials without privacyLevel (legacy records) are treated as public
    const level = profile?.privacyLevel ?? 'public';
    if (!profile || level !== 'public') {
      throw new NotFoundException('Memorial not found');
    }
    return this.toMemorialResponse(profile, { withEntitlements: true });
  }

  @UseGuards(AdminAuthGuard)
  @Get()
  async list(@CurrentUser() user: AuthUserPayload) {
    const profiles = await this.profiles.listAll();
    const memorials = profiles.filter((p) => p.profileType === 'memorial');
    const accessible = [];
    for (const p of memorials) {
      if (await this.auth.canAccessMemorial(user, p.profileId)) {
        accessible.push(p);
      }
    }
    return Promise.all(
      accessible.map((p) =>
        this.toMemorialResponse(p, { withEntitlements: true }),
      ),
    );
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get(':id')
  async get(@Param('id') id: string) {
    const profile = await this.profiles.findById(id);
    if (!profile) throw new NotFoundException('Memorial not found');
    return this.toMemorialResponse(profile, { withEntitlements: true });
  }

  @UseGuards(AdminAuthGuard)
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateMemorialDto,
  ) {
    await this.auth.assertOwner(user);
    const createDto = memorialToCreateProfile({
      ...dto,
      biography: storeBiographyHtml(dto.biography),
      lifeHistory: storeBiographyHtml(dto.lifeHistory),
    });
    let profile = await this.profiles.create(ADMIN_USER_SUB, createDto);
  if (dto.primaryAdminEmail?.trim()) {
      const primary = dto.primaryAdminEmail.trim().toLowerCase();
      profile = await this.profiles.update(profile.profileId, {
        primaryAdminEmail: primary,
      });
      await this.auth.ensureMemorialPrimaryAdmin(primary, profile.profileId);
    }
    await this.contributors.ensureOwner(profile.profileId, user);
    await this.history.record({
      memorialId: profile.profileId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'memorial',
      entityId: profile.profileId,
      summary: `Created memorial ${profile.fullName}`,
    });
    return this.toMemorialResponse(profile);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateMemorialDto,
  ) {
    await this.entitlements.requireMemorialUpdateAccess(
      id,
      dto as unknown as Record<string, unknown>,
    );
    const profile = await this.profiles.update(
      id,
      memorialToUpdateProfile({
        ...dto,
        biography: storeBiographyHtml(dto.biography),
        lifeHistory: storeBiographyHtml(dto.lifeHistory),
      }),
    );
    const fields = Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);
    await this.history.record({
      memorialId: id,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: id,
      summary: `Updated memorial details${fields.length ? ` (${fields.join(', ')})` : ''}`,
    });
    return this.toMemorialResponse(profile);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':id/transfer-owner')
  async transferOwner(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: TransferMemorialOwnerDto,
  ) {
    const profile = await this.profiles.findById(id);
    if (!profile) throw new NotFoundException('Memorial not found');
    const result = await this.auth.transferMemorialOwner(user, profile, {
      newOwnerEmail: dto.newOwnerEmail,
      revokePreviousOwner: dto.revokePreviousOwner,
    });
    await this.history.record({
      memorialId: id,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'memorial',
      entityId: id,
      summary: `Transferred memorial owner admin to ${result.primaryAdminEmail}`,
    });
    return result;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':id/biography/upload/presign')
  async presignBiographyImage(
    @Param('id') id: string,
    @Body() dto: ProfilePhotoPresignDto,
  ) {
    await this.entitlements.requirePortraitUpload(id, dto.fileSize);
    const contentType = dto.contentType.split(';')[0].trim().toLowerCase();
    const mediaType = this.s3.resolveMediaType('photo', contentType);
    if (mediaType !== 'photo') {
      throw new BadRequestException('Biography uploads must be images');
    }
    this.s3.validateUpload(mediaType, contentType, dto.fileSize);
    const ext = (dto.fileExtension || 'jpg').replace(/^\./, '').toLowerCase();
    const fileKey = this.s3.buildBiographyUploadKey(id, newId(), ext);
    const uploadUrl = await this.s3.getUploadUrl(fileKey, contentType);
    return { fileKey, uploadUrl };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':id/biography/upload/confirm')
  async confirmBiographyImage(
    @Param('id') id: string,
    @Body() dto: ProfilePhotoConfirmDto,
  ) {
    const expectedPrefix = `profiles/${id}/biography/`;
    if (!dto.fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid biography image key');
    }
    const imageUrl = await this.s3.getReadUrl(dto.fileKey);
    return { fileKey: dto.fileKey, imageUrl };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':id/profile-photo/presign')
  async presignProfilePhoto(
    @Param('id') id: string,
    @Body() dto: ProfilePhotoPresignDto,
  ) {
    await this.entitlements.requirePortraitUpload(id, dto.fileSize);
    this.s3.validateUpload('photo', dto.contentType, dto.fileSize);
    const fileKey = this.s3.buildProfilePhotoKey(id, dto.fileExtension);
    return this.s3.getUploadUrl(fileKey, dto.contentType).then((uploadUrl) => ({
      fileKey,
      uploadUrl,
    }));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Post(':id/profile-photo/confirm')
  async confirmProfilePhoto(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: ProfilePhotoConfirmDto,
  ) {
    await this.entitlements.requirePortraitUpload(id);
    const expectedPrefix = `profiles/${id}/profile-photo.`;
    if (!dto.fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid profile photo key');
    }
    const profile = await this.profiles.update(id, {
      profilePhotoUrl: `${S3_PHOTO_PREFIX}${dto.fileKey}`,
    });
    await this.history.record({
      memorialId: id,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'media',
      entityId: id,
      summary: 'Updated profile photo',
    });
    return this.toMemorialResponse(profile);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
  ) {
    await this.auth.assertOwner(user);
    const profile = await this.profiles.findById(id);
    await this.profiles.delete(id);
    await this.history.record({
      memorialId: id,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'memorial',
      entityId: id,
      summary: `Deleted memorial ${profile?.fullName ?? id}`,
    });
    return { success: true };
  }
}
