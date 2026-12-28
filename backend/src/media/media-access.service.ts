import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { PeopleService } from '../people/people.service';
import { ProfilesService } from '../profiles/profiles.service';
import type {
  AuthUserPayload,
  MediaAccessRecord,
  MediaRecord,
  MediaVisitorType,
} from '../common/types';
import { isoNow } from '../common/utils';
import { MediaService } from './media.service';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';
import { collectPublishedBookMediaIds } from './book-media.util';
import {
  isMediaAccessRecord,
  mediaAccessId,
  memorialMediaIsPrivate,
  normalizeMediaEmail,
} from './media-access.util';
import type {
  RequestMediaAccessDto,
  UpdateMediaAccessDto,
} from './dto/media-access.dto';

export type MediaAccessPublicResult = {
  status: MediaAccessRecord['status'] | 'public';
  message: string;
  accessToken?: string;
  items?: MediaRecord[];
  viewCount?: number;
};

@Injectable()
export class MediaAccessService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly profiles: ProfilesService,
    private readonly people: PeopleService,
    private readonly media: MediaService,
    private readonly auth: AuthService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async galleryAllowed(profileId: string): Promise<boolean> {
    const ent = await this.entitlements.getEffectiveEntitlementsById(profileId);
    return (
      ent.features.includes('photoGallery') ||
      ent.features.includes('tributeAudioVideo')
    );
  }

  private table() {
    return this.db.table('media');
  }

  async publicStatus(profileId: string): Promise<{
    visibility: 'private' | 'public';
    locked: boolean;
  }> {
    const profile = await this.requireProfile(profileId);
    const locked = memorialMediaIsPrivate(profile.mediaVisibility);
    return {
      visibility: locked ? 'private' : 'public',
      locked,
    };
  }

  async listPublicMedia(
    profileId: string,
    accessToken?: string,
    user?: AuthUserPayload,
  ): Promise<MediaRecord[]> {
    const profile = await this.requireProfile(profileId);
    if (!(await this.galleryAllowed(profileId))) {
      return [];
    }
    if (!memorialMediaIsPrivate(profile.mediaVisibility)) {
      return this.media.listPublicApproved(profileId);
    }
    if (
      user &&
      (await this.auth.canAccessMemorial(user, profileId, 'media'))
    ) {
      return this.media.listPublicApproved(profileId);
    }
    if (!accessToken) {
      throw new ForbiddenException(
        'This memorial media is private. Request permission with your email.',
      );
    }
    const { email } = this.auth.verifyMediaAccessToken(accessToken, profileId);
    const record = await this.getAccess(profileId, email);
    if (!record || record.status !== 'approved') {
      throw new ForbiddenException(
        'Permission is required before viewing this media.',
      );
    }
    return this.media.listPublicApproved(profileId);
  }

  /**
   * Published Kalvettu / death-notice images stay readable when the gallery is
   * private. Other approved gallery items still need permission.
   */
  async listBookMedia(profileId: string): Promise<MediaRecord[]> {
    const profile = await this.requireProfile(profileId);
    const ids = collectPublishedBookMediaIds(profile);
    if (ids.size === 0) return [];
    const approved = await this.media.listPublicApproved(profileId);
    return approved.filter((item) => ids.has(item.mediaId));
  }

  async requestAccess(
    profileId: string,
    dto: RequestMediaAccessDto,
  ): Promise<MediaAccessPublicResult> {
    const profile = await this.requireProfile(profileId);
    const email = normalizeMediaEmail(dto.email);
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Enter a valid email address.');
    }

    if (!memorialMediaIsPrivate(profile.mediaVisibility)) {
      const items = (await this.galleryAllowed(profileId))
        ? await this.media.listPublicApproved(profileId)
        : [];
      return {
        status: 'public',
        message: 'This memorial media is public.',
        items,
      };
    }

    const existing = await this.getAccess(profileId, email);
    if (existing?.status === 'approved') {
      return this.grantApprovedView(profileId, existing);
    }
    if (existing?.status === 'pending') {
      const latestPending = await this.getAccess(profileId, email);
      if (latestPending?.status === 'approved') {
        return this.grantApprovedView(profileId, latestPending);
      }
      if (latestPending?.status === 'pending') {
        return {
          status: 'pending',
          message:
            'Request sent. The family can grant or decline this request. After access is granted, click Check again and view photos.',
        };
      }
    }

    const people = await this.people.list(profileId);
    const matched = people.find(
      (p) => p.email && normalizeMediaEmail(p.email) === email,
    );

    const visitorType: MediaVisitorType =
      dto.visitorType ?? existing?.visitorType ?? (matched ? 'family' : 'friend');

    let linkedPersonId =
      dto.linkedPersonId ?? existing?.linkedPersonId ?? matched?.personId;
    if (visitorType === 'friend' && !linkedPersonId) {
      throw new BadRequestException(
        'Friends must choose which family-tree person they are linked to.',
      );
    }
    if (linkedPersonId && !people.some((p) => p.personId === linkedPersonId)) {
      throw new BadRequestException('That family-tree person was not found.');
    }

    const linked = linkedPersonId
      ? people.find((p) => p.personId === linkedPersonId)
      : undefined;
    const now = isoNow();
    const record: MediaAccessRecord = {
      profileId,
      mediaId: mediaAccessId(email),
      recordKind: 'media_access',
      email,
      name: dto.name?.trim() || existing?.name,
      visitorType,
      linkedPersonId: linked?.personId,
      linkedPersonName: linked?.fullName,
      status: 'pending',
      viewCount: existing?.viewCount ?? 0,
      lastViewedAt: existing?.lastViewedAt,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await this.db.put(this.table(), record);
    const latest = await this.getAccess(profileId, email);
    if (latest?.status === 'approved') {
      return this.grantApprovedView(profileId, latest);
    }

    if (existing?.status === 'denied') {
      return {
        status: 'pending',
        message:
          'Your previous request was declined. A new request is waiting for the family to grant or decline. After access is granted, this page will open the photos. You can also click Check again and view photos.',
      };
    }
    return {
      status: 'pending',
      message:
        'Request sent. The family can grant or decline this request. After access is granted, this page will open the photos. You can also click Check again and view photos.',
    };
  }

  async listRequests(profileId: string): Promise<MediaAccessRecord[]> {
    const items = await this.db.query<MediaAccessRecord | Record<string, unknown>>(
      this.table(),
      {
        KeyConditionExpression: 'profileId = :pid',
        ExpressionAttributeValues: { ':pid': profileId },
      },
    );
    return items
      .filter(isMediaAccessRecord)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async updateRequest(
    profileId: string,
    dto: UpdateMediaAccessDto,
    actorEmail: string,
  ): Promise<MediaAccessRecord> {
    const email = normalizeMediaEmail(dto.email);
    const existing = await this.getAccess(profileId, email);
    if (!existing) throw new NotFoundException('Media access request not found');

    const people = await this.people.list(profileId);
    let linkedPersonId = dto.linkedPersonId ?? existing.linkedPersonId;
    if (linkedPersonId && !people.some((p) => p.personId === linkedPersonId)) {
      throw new BadRequestException('That family-tree person was not found.');
    }

    const nextStatus = dto.status ?? existing.status;
    if (nextStatus === 'approved' && !linkedPersonId) {
      throw new BadRequestException(
        'Link this person in the family tree before granting media access.',
      );
    }

    const linked = linkedPersonId
      ? people.find((p) => p.personId === linkedPersonId)
      : undefined;

    if (linked && !linked.email) {
      await this.people.update(profileId, linked.personId, { email });
    }

    const now = isoNow();
    const updated: MediaAccessRecord = {
      ...existing,
      linkedPersonId: linked?.personId,
      linkedPersonName: linked?.fullName,
      status: nextStatus,
      updatedAt: now,
      approvedAt:
        nextStatus === 'approved' ? now : existing.approvedAt,
      approvedBy:
        nextStatus === 'approved' ? actorEmail : existing.approvedBy,
      deniedAt: nextStatus === 'denied' ? now : existing.deniedAt,
      deniedBy: nextStatus === 'denied' ? actorEmail : existing.deniedBy,
    };
    await this.db.put(this.table(), updated);
    return updated;
  }

  async setVisibility(
    profileId: string,
    mediaVisibility: 'private' | 'public',
  ) {
    return this.profiles.update(profileId, { mediaVisibility });
  }

  private async grantApprovedView(
    profileId: string,
    record: MediaAccessRecord,
  ): Promise<MediaAccessPublicResult> {
    const now = isoNow();
    const updated: MediaAccessRecord = {
      ...record,
      viewCount: (record.viewCount ?? 0) + 1,
      lastViewedAt: now,
      updatedAt: now,
    };
    await this.db.put(this.table(), updated);
    const items = (await this.galleryAllowed(profileId))
      ? await this.media.listPublicApproved(profileId)
      : [];
    return {
      status: 'approved',
      message: 'Permission granted.',
      accessToken: this.auth.signMediaAccessToken(profileId, record.email),
      items,
      viewCount: updated.viewCount,
    };
  }

  private async getAccess(
    profileId: string,
    email: string,
  ): Promise<MediaAccessRecord | null> {
    const item = await this.db.get<MediaAccessRecord>(this.table(), {
      profileId,
      mediaId: mediaAccessId(email),
    });
    return item && isMediaAccessRecord(item) ? item : null;
  }

  private async requireProfile(profileId: string) {
    const profile = await this.profiles.findById(profileId);
    if (!profile) throw new NotFoundException('Memorial not found');
    return profile;
  }
}
