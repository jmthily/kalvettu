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
import { ProfilesService } from './profiles.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { CreateProfileDto, UpdateProfileDto } from './dto/profile.dto';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { ContributorsService } from '../contributors/contributors.service';
import { ADMIN_USER_SUB, AuthService } from '../auth/auth.service';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

@Controller('profiles')
export class ProfilesController {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly contributors: ContributorsService,
    private readonly auth: AuthService,
    private readonly entitlements: EntitlementsService,
  ) {}

  @Get('public/:slug')
  async getPublic(@Param('slug') slug: string) {
    const profile = await this.profiles.findBySlug(slug);
    if (!profile || profile.privacyLevel !== 'public') {
      return { error: 'Not found' };
    }
    return profile;
  }

  @UseGuards(AdminAuthGuard)
  @Get()
  async list(@CurrentUser() user: AuthUserPayload) {
    const all = await this.profiles.listAll();
    const accessible = [];
    for (const p of all) {
      if (await this.auth.canAccessMemorial(user, p.profileId)) {
        accessible.push(p);
      }
    }
    return accessible;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get(':id')
  get(@Param('id') id: string) {
    return this.profiles.findById(id);
  }

  @UseGuards(AdminAuthGuard)
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateProfileDto,
  ) {
    await this.auth.assertOwner(user);
    const profile = await this.profiles.create(ADMIN_USER_SUB, dto);
    await this.contributors.ensureOwner(profile.profileId, user);
    return profile;
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateProfileDto) {
    await this.entitlements.requireMemorialUpdateAccess(
      id,
      dto as unknown as Record<string, unknown>,
    );
    return this.profiles.update(id, dto);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @RequirePermission('memorial')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.profiles.delete(id);
    return { success: true };
  }
}
