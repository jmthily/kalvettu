import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { HistoryService } from './history.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

@Controller('memorials/:memorialId/history')
export class HistoryController {
  constructor(
    private readonly history: HistoryService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** Edit history for one memorial — only admins with access to it. */
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    await this.entitlements.requireFeature(memorialId, 'history');
    return this.history.list(memorialId);
  }
}
