import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { S3Service } from '../s3/s3.service';
import { MediaRecord, MediaType, PrivacyLevel } from '../common/types';
import { isoNow, newId } from '../common/utils';
import { ConfirmUploadDto, PresignUploadDto } from './dto/media.dto';
import { isMediaAccessId, isMediaAccessRecord } from './media-access.util';

@Injectable()
export class MediaService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly s3: S3Service,
  ) {}

  private table() {
    return this.db.table('media');
  }

  async presignUpload(
    profileId: string,
    dto: PresignUploadDto,
  ): Promise<{ mediaId: string; fileKey: string; uploadUrl: string }> {
    this.s3.validateUpload(dto.mediaType, dto.contentType, dto.fileSize);
    const mediaId = newId();
    const fileKey = this.s3.buildKey(profileId, mediaId, dto.mediaType, dto.fileExtension);
    const uploadUrl = await this.s3.getUploadUrl(fileKey, dto.contentType);
    return { mediaId, fileKey, uploadUrl };
  }

  async confirmUpload(
    profileId: string,
    userSub: string,
    dto: ConfirmUploadDto,
  ): Promise<MediaRecord & { duplicate?: boolean }> {
    const existing = await this.listRaw(profileId);

    // Prefer content hash; also catch exact same fileKey re-confirm.
    if (dto.contentHash) {
      const match = existing.find(
        (m) =>
          m.contentHash === dto.contentHash &&
          m.mediaType === (dto.mediaType as MediaType),
      );
      if (match) {
        if (match.fileKey !== dto.fileKey) {
          await this.s3.deleteObject(dto.fileKey).catch(() => undefined);
        }
        return {
          ...match,
          fileUrl: await this.s3.getReadUrl(match.fileKey),
          duplicate: true,
        };
      }
    }

    const sameKey = existing.find((m) => m.fileKey === dto.fileKey);
    if (sameKey) {
      return {
        ...sameKey,
        fileUrl: await this.s3.getReadUrl(sameKey.fileKey),
        duplicate: true,
      };
    }

    const record: MediaRecord = {
      profileId,
      mediaId: dto.mediaId,
      uploadedByUserSub: userSub,
      mediaType: dto.mediaType as MediaType,
      fileKey: dto.fileKey,
      fileUrl: await this.s3.getReadUrl(dto.fileKey),
      caption: dto.caption,
      privacyLevel: (dto.privacyLevel as PrivacyLevel) ?? 'public',
      approved: false,
      contentHash: dto.contentHash,
      createdAt: isoNow(),
    };
    await this.db.put(this.table(), record);
    return record;
  }

  private async listRaw(profileId: string): Promise<MediaRecord[]> {
    const items = await this.db.query<MediaRecord>(this.table(), {
      KeyConditionExpression: 'profileId = :pid',
      ExpressionAttributeValues: { ':pid': profileId },
    });
    return items.filter(
      (m) => m.fileKey && !isMediaAccessRecord(m) && !isMediaAccessId(m.mediaId),
    );
  }

  async list(profileId: string, publicApprovedOnly = false): Promise<MediaRecord[]> {
    const items = await this.listRaw(profileId);
    if (!publicApprovedOnly) {
      return Promise.all(
        items.map(async (m) => ({
          ...m,
          fileUrl: await this.s3.getReadUrl(m.fileKey),
        })),
      );
    }
    return this.listPublicApproved(profileId);
  }

  /** Approved public gallery items with inline signed URLs (no download filename). */
  async listPublicApproved(profileId: string): Promise<MediaRecord[]> {
    const items = await this.listRaw(profileId);
    const approved = items.filter((m) => m.approved && m.privacyLevel === 'public');
    return Promise.all(
      approved.map(async (m) => ({
        ...m,
        fileUrl: await this.s3.getReadUrl(m.fileKey, 60 * 60 * 24, {
          inline: true,
        }),
      })),
    );
  }

  async setApproved(profileId: string, mediaId: string, approved: boolean) {
    const item = await this.db.get<MediaRecord>(this.table(), { profileId, mediaId });
    if (!item) throw new NotFoundException('Media not found');
    item.approved = approved;
    await this.db.put(this.table(), item);
    return item;
  }

  async delete(profileId: string, mediaId: string): Promise<void> {
    if (isMediaAccessId(mediaId)) {
      throw new BadRequestException('Cannot delete a media access record here');
    }
    const item = await this.db.get<MediaRecord>(this.table(), { profileId, mediaId });
    await this.db.delete(this.table(), { profileId, mediaId });
    if (item?.fileKey) {
      await this.s3.deleteObject(item.fileKey).catch(() => undefined);
    }
  }

  /**
   * Keep one copy per contentHash (or fileKey). Prefer approved, then oldest.
   * Deletes duplicate Dynamo rows and their S3 objects.
   */
  async dedupe(profileId: string): Promise<{ removed: number; kept: number }> {
    const items = await this.listRaw(profileId);
    const groups = new Map<string, MediaRecord[]>();

    for (const item of items) {
      const key =
        item.contentHash != null && item.contentHash.length > 0
          ? `hash:${item.mediaType}:${item.contentHash}`
          : `file:${item.fileKey}`;
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }

    let removed = 0;
    let kept = 0;

    for (const group of groups.values()) {
      if (group.length === 1) {
        kept += 1;
        continue;
      }
      const ranked = [...group].sort((a, b) => {
        if (a.approved !== b.approved) return a.approved ? -1 : 1;
        return a.createdAt.localeCompare(b.createdAt);
      });
      const keep = ranked[0];
      kept += 1;
      for (const dup of ranked.slice(1)) {
        await this.db.delete(this.table(), {
          profileId,
          mediaId: dup.mediaId,
        });
        // Only delete S3 if no other kept record shares the same key.
        if (dup.fileKey !== keep.fileKey) {
          await this.s3.deleteObject(dup.fileKey).catch(() => undefined);
        }
        removed += 1;
      }
    }

    return { removed, kept };
  }
}
