import { Injectable, NotFoundException } from '@nestjs/common';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { StoryRecord, PrivacyLevel, StoryType } from '../common/types';
import { isoNow, newId } from '../common/utils';
import { CreateStoryDto } from './dto/story.dto';

function compareBySortOrder(a: StoryRecord, b: StoryRecord): number {
  const aOrder = a.sortOrder;
  const bOrder = b.sortOrder;
  if (aOrder != null && bOrder != null) return aOrder - bOrder;
  if (aOrder != null) return -1;
  if (bOrder != null) return 1;
  return a.createdAt.localeCompare(b.createdAt);
}

@Injectable()
export class StoriesService {
  constructor(private readonly db: DynamoDbService) {}

  private table() {
    return this.db.table('stories');
  }

  private async nextSortOrder(profileId: string): Promise<number> {
    const tributes = await this.listTributes(profileId);
    if (tributes.length === 0) return 0;
    const orders = tributes
      .map((t) => t.sortOrder)
      .filter((n): n is number => n != null);
    return orders.length > 0 ? Math.max(...orders) + 1 : tributes.length;
  }

  async create(
    profileId: string,
    userSub: string | undefined,
    dto: CreateStoryDto,
    autoApprove = false,
  ): Promise<StoryRecord> {
    const storyId = newId();
    const record: StoryRecord = {
      profileId,
      storyId,
      contributorUserSub: userSub,
      personId: dto.personId,
      storyType: (dto.storyType as StoryType) ?? 'tribute',
      title: dto.title,
      content: dto.content ?? dto.message ?? '',
      mediaUrl: dto.mediaUrl,
      contributorName: dto.contributorName ?? dto.name,
      contributorRelationship: dto.contributorRelationship ?? dto.relationship,
      contributorLocation: dto.contributorLocation ?? dto.location,
      privacyLevel: (dto.privacyLevel as PrivacyLevel) ?? 'public',
      approved: autoApprove,
      sortOrder: await this.nextSortOrder(profileId),
      createdAt: isoNow(),
    };
    await this.db.put(this.table(), record);
    return record;
  }

  async list(profileId: string, approvedOnly = false): Promise<StoryRecord[]> {
    const stories = await this.db.query<StoryRecord>(this.table(), {
      KeyConditionExpression: 'profileId = :pid',
      ExpressionAttributeValues: { ':pid': profileId },
    });
    const filtered = approvedOnly
      ? stories.filter((s) => s.approved && s.privacyLevel === 'public')
      : stories;
    return filtered.sort(compareBySortOrder);
  }

  async listTributes(
    profileId: string,
    approvedOnly = false,
  ): Promise<StoryRecord[]> {
    const stories = await this.list(profileId, approvedOnly);
    return stories.filter((s) => s.storyType === 'tribute');
  }

  async listCare(profileId: string, approvedOnly = false): Promise<StoryRecord[]> {
    const stories = await this.list(profileId, approvedOnly);
    return stories.filter((s) => s.storyType === 'care');
  }

  async findOne(profileId: string, storyId: string): Promise<StoryRecord | null> {
    return this.db.get<StoryRecord>(this.table(), { profileId, storyId });
  }

  async setApproved(profileId: string, storyId: string, approved: boolean) {
    const story = await this.findOne(profileId, storyId);
    if (!story) throw new NotFoundException('Story not found');
    story.approved = approved;
    if (approved && story.sortOrder == null) {
      story.sortOrder = await this.nextSortOrder(profileId);
    }
    await this.db.put(this.table(), story);
    return story;
  }

  async reorderTributes(profileId: string, tributeIds: string[]): Promise<void> {
    for (let i = 0; i < tributeIds.length; i++) {
      const story = await this.findOne(profileId, tributeIds[i]);
      if (!story || story.storyType !== 'tribute') {
        throw new NotFoundException('Tribute not found');
      }
      if (!story.approved) {
        throw new NotFoundException('Only approved tributes can be reordered');
      }
      story.sortOrder = i;
      await this.db.put(this.table(), story);
    }
  }

  async updateTribute(
    profileId: string,
    storyId: string,
    fields: {
      name?: string;
      relationship?: string;
      location?: string;
      message?: string;
    },
  ): Promise<StoryRecord> {
    const story = await this.findOne(profileId, storyId);
    if (!story || story.storyType !== 'tribute') {
      throw new NotFoundException('Tribute not found');
    }
    if (fields.name !== undefined) story.contributorName = fields.name;
    if (fields.relationship !== undefined) {
      story.contributorRelationship = fields.relationship;
    }
    if (fields.location !== undefined) story.contributorLocation = fields.location;
    if (fields.message !== undefined) story.content = fields.message;
    await this.db.put(this.table(), story);
    return story;
  }

  async reactToTribute(
    profileId: string,
    storyId: string,
    kind: 'like' | 'prayer',
  ): Promise<{ likesCount: number; prayersCount: number }> {
    const story = await this.findOne(profileId, storyId);
    if (!story || story.storyType !== 'tribute' || !story.approved) {
      throw new NotFoundException('Tribute not found');
    }
    if (kind === 'like') {
      story.likesCount = (story.likesCount ?? 0) + 1;
    } else {
      story.prayersCount = (story.prayersCount ?? 0) + 1;
    }
    await this.db.put(this.table(), story);
    return {
      likesCount: story.likesCount ?? 0,
      prayersCount: story.prayersCount ?? 0,
    };
  }

  async delete(profileId: string, storyId: string): Promise<void> {
    await this.db.delete(this.table(), { profileId, storyId });
  }
}
