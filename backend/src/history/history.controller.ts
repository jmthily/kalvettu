import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { HistoryService } from './history.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';
import { MediaAccessService } from '../media/media-access.service';
import type { HistoryRecord } from '../common/types';

@Controller('memorials/:memorialId/history')
export class HistoryController {
  constructor(
    private readonly history: HistoryService,
    private readonly entitlements: EntitlementsService,
    private readonly mediaAccess: MediaAccessService,
  ) {}

  /** Edit history for one memorial — only admins with access to it. */
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    await this.entitlements.requireFeature(memorialId, 'history');
    const recorded = await this.history.list(memorialId);
    const accessHistory = await this.mediaAccessHistory(memorialId, recorded);
    return [...recorded, ...accessHistory].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }

  private async mediaAccessHistory(
    memorialId: string,
    recorded: HistoryRecord[],
  ): Promise<HistoryRecord[]> {
    const requests = await this.mediaAccess.listRequests(memorialId);
    const extras: HistoryRecord[] = [];
    for (const row of requests) {
      const who = row.linkedPersonName
        ? `${row.email} (${row.linkedPersonName})`
        : row.email;
      if (row.approvedAt) {
        const summary = `Granted media access to ${who}`;
        if (!recorded.some((entry) => entry.summary === summary)) {
          extras.push({
            memorialId,
            historyId: `media-access-grant-${row.mediaId}-${row.approvedAt}`,
            actorEmail: row.approvedBy || 'family',
            action: 'approve',
            entity: 'media',
            entityId: row.mediaId,
            summary,
            createdAt: row.approvedAt,
          });
        }
      }
      if (row.deniedAt || row.status === 'denied') {
        const createdAt = row.deniedAt || row.updatedAt;
        const summary = `Declined media access for ${who}`;
        if (!recorded.some((entry) => entry.summary === summary)) {
          extras.push({
            memorialId,
            historyId: `media-access-decline-${row.mediaId}-${createdAt}`,
            actorEmail: row.deniedBy || 'family',
            action: 'decline',
            entity: 'media',
            entityId: row.mediaId,
            summary,
            createdAt,
          });
        }
      }
    }
    return extras;
  }
}
