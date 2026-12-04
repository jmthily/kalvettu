import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { HistoryService } from './history.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';

@Controller('memorials/:memorialId/history')
export class HistoryController {
  constructor(private readonly history: HistoryService) {}

  /** Edit history for one memorial — only admins with access to it. */
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  list(@Param('memorialId') memorialId: string) {
    return this.history.list(memorialId);
  }
}
