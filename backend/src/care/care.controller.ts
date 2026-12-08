import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { StoriesService } from '../stories/stories.service';
import { ProfilesService } from '../profiles/profiles.service';
import { toCareGesture } from '../common/memorial-mapper';
import {
  CARE_GESTURE_VALUES,
  CreateCareDto,
  isCareGestureValue,
  type CareGestureValue,
} from './dto/create-care.dto';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CareActionDto } from './dto/care-action.dto';
import { HistoryService } from '../history/history.service';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';

function resolveGestures(dto: CreateCareDto): CareGestureValue[] {
  const raw = [
    ...(Array.isArray(dto.gestures) ? dto.gestures : []),
    ...(dto.gesture ? [dto.gesture] : []),
  ]
    .map((g) => (typeof g === 'string' ? g.trim().toLowerCase() : ''))
    .filter(Boolean);

  const unique = [...new Set(raw)];
  if (unique.length === 0) {
    throw new BadRequestException(
      `Select at least one gesture. Allowed: ${CARE_GESTURE_VALUES.join(', ')}`,
    );
  }

  const invalid = unique.filter((g) => !isCareGestureValue(g));
  if (invalid.length > 0) {
    throw new BadRequestException(
      `Invalid gesture(s): ${invalid.join(', ')}. Allowed: ${CARE_GESTURE_VALUES.join(', ')}`,
    );
  }

  return unique as CareGestureValue[];
}

@Controller('memorials/:memorialId/care')
export class CareController {
  constructor(
    private readonly stories: StoriesService,
    private readonly profiles: ProfilesService,
    private readonly history: HistoryService,
  ) {}

  private async assertPublicMemorial(memorialId: string) {
    const profile = await this.profiles.findById(memorialId);
    const level = profile?.privacyLevel ?? 'public';
    if (!profile || level !== 'public') {
      throw new NotFoundException('Memorial not found');
    }
  }

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    await this.assertPublicMemorial(memorialId);
    const rows = await this.stories.listCare(memorialId, true);
    return rows.map(toCareGesture);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const rows = await this.stories.listCare(memorialId);
    return rows.map(toCareGesture);
  }

  @Post()
  async create(
    @Param('memorialId') memorialId: string,
    @Body() dto: CreateCareDto,
  ) {
    await this.assertPublicMemorial(memorialId);
    const gestures = resolveGestures(dto);
    const note = dto.note?.trim() || '';
    const name = dto.name?.trim() || undefined;
    const created = [];

    for (const gesture of gestures) {
      const story = await this.stories.create(
        memorialId,
        undefined,
        {
          storyType: 'care',
          content: JSON.stringify({ gesture, note }),
          contributorName: name,
          privacyLevel: 'public',
        },
        // Care gestures appear on the memorial portrait immediately.
        true,
      );
      await this.history.record({
        memorialId,
        actorEmail: name || 'public-visitor',
        action: 'create',
        entity: 'care',
        entityId: story.storyId,
        summary: `Care gesture submitted (${gesture})`,
      });
      created.push(toCareGesture(story));
    }

    // Always return an array so multi-select and single submit share one shape.
    return created;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Post(':careId/approve')
  async approve(
    @CurrentUser() user: AuthUserPayload,
    @Param('careId') careId: string,
    @Body() dto: CareActionDto,
  ) {
    const story = await this.stories.setApproved(dto.memorialId, careId, true);
    await this.history.record({
      memorialId: dto.memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'approve',
      entity: 'care',
      entityId: careId,
      summary: `Approved care gesture (${careId})`,
    });
    return toCareGesture(story);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Post(':careId/reject')
  async reject(
    @CurrentUser() user: AuthUserPayload,
    @Param('careId') careId: string,
    @Body() dto: CareActionDto,
  ) {
    await this.stories.delete(dto.memorialId, careId);
    await this.history.record({
      memorialId: dto.memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'care',
      entityId: careId,
      summary: `Rejected/deleted care gesture (${careId})`,
    });
    return { success: true };
  }
}
