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
import { StoriesService } from './stories.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { OptionalAuthGuard } from '../auth/optional-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { ContributorGuard } from '../common/guards/contributor.guard';
import { TributeContributorGuard } from '../common/guards/tribute-contributor.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { ApproveStoryDto, CreateStoryDto } from './dto/story.dto';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

@Controller('profiles/:profileId/stories')
export class StoriesController {
  constructor(
    private readonly stories: StoriesService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertStoryContent(profileId: string, dto: CreateStoryDto) {
    const message = dto.message ?? dto.content ?? '';
    if (dto.storyType === 'care') {
      await this.entitlements.requireFeature(profileId, 'careGestures');
      return;
    }
    await this.entitlements.requireTributeContent(profileId, message);
    if (dto.mediaUrl) {
      await this.entitlements.requireTributeUpload(profileId, 'photo');
    }
  }

  @Get('public')
  listPublic(@Param('profileId') profileId: string) {
    return this.stories.list(profileId, true);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Get()
  list(@Param('profileId') profileId: string) {
    return this.stories.list(profileId);
  }

  @UseGuards(OptionalAuthGuard)
  @Post('public-tribute')
  async publicTribute(
    @Param('profileId') profileId: string,
    @Body() dto: CreateStoryDto,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    await this.assertStoryContent(profileId, dto);
    return this.stories.create(profileId, user?.sub, dto, false);
  }

  @UseGuards(AdminAuthGuard, TributeContributorGuard)
  @RequirePermission('tributes')
  @Post()
  async create(
    @Param('profileId') profileId: string,
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateStoryDto,
  ) {
    await this.assertStoryContent(profileId, dto);
    return this.stories.create(profileId, user.sub, dto, false);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Patch(':storyId/approve')
  approve(
    @Param('profileId') profileId: string,
    @Param('storyId') storyId: string,
    @Body() dto: ApproveStoryDto,
  ) {
    return this.stories.setApproved(profileId, storyId, dto.approved);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('tributes')
  @Delete(':storyId')
  async remove(
    @Param('profileId') profileId: string,
    @Param('storyId') storyId: string,
  ) {
    await this.stories.delete(profileId, storyId);
    return { success: true };
  }
}
