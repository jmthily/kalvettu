import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { SesService } from '../ses/ses.service';
import type { ProposeHymnDto } from './dto/propose-hymn.dto';
import {
  HYMN_LIBRARY_CURATOR_EMAIL_DEFAULT,
  type HymnLibraryCategory,
  type HymnLibraryItem,
  type HymnLibraryStatus,
} from './hymn-library.types';

@Injectable()
export class HymnLibraryService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
    private readonly ses: SesService,
  ) {}

  private table(): string {
    return (
      this.config.get<string>('dynamodb.hymnLibrary') ?? 'KalvettuHymnLibrary'
    );
  }

  curatorEmail(): string {
    return (
      this.config.get<string>('hymnLibrary.curatorEmail') ??
      HYMN_LIBRARY_CURATOR_EMAIL_DEFAULT
    )
      .trim()
      .toLowerCase();
  }

  isCurator(email: string | undefined | null): boolean {
    if (!email) return false;
    return email.trim().toLowerCase() === this.curatorEmail();
  }

  private async listAll(): Promise<HymnLibraryItem[]> {
    try {
      return await this.db.scan<HymnLibraryItem>(this.table());
    } catch (err) {
      console.warn(
        '[HymnLibrary] scan failed (create KalvettuHymnLibrary table?):',
        err instanceof Error ? err.message : err,
      );
      return [];
    }
  }

  async listApproved(category?: HymnLibraryCategory): Promise<HymnLibraryItem[]> {
    const items = await this.listAll();
    return items
      .filter((i) => i.status === 'approved')
      .filter((i) => !category || i.category === category)
      .sort((a, b) => a.title.localeCompare(b.title, 'ta'));
  }

  async listPending(): Promise<HymnLibraryItem[]> {
    const items = await this.listAll();
    return items
      .filter(
        (i) => i.status === 'pending_new' || i.status === 'pending_edit',
      )
      .sort((a, b) => (b.proposedAt ?? '').localeCompare(a.proposedAt ?? ''));
  }

  async propose(
    dto: ProposeHymnDto,
    actorEmail: string,
  ): Promise<{ item: HymnLibraryItem; appliedImmediately: boolean }> {
    const now = new Date().toISOString();
    const curator = this.isCurator(actorEmail);
    const title = dto.title.trim();
    const text = dto.text.trim();
    const tamilTitle = dto.tamilTitle?.trim() || undefined;
    const note = dto.note?.trim() || undefined;

    if (dto.targetHymnId) {
      const existing = await this.db.get<HymnLibraryItem>(this.table(), {
        hymnId: dto.targetHymnId,
      });
      if (!existing || existing.status !== 'approved') {
        throw new NotFoundException('Approved hymn not found for correction');
      }

      if (curator) {
        const updated: HymnLibraryItem = {
          ...existing,
          title,
          tamilTitle: tamilTitle ?? existing.tamilTitle,
          text,
          category: dto.category,
          updatedAt: now,
          approvedByEmail: actorEmail.trim().toLowerCase(),
          approvedAt: now,
          note,
        };
        await this.db.put(this.table(), updated);
        return { item: updated, appliedImmediately: true };
      }

      const pending: HymnLibraryItem = {
        hymnId: `pending-${randomUUID()}`,
        category: dto.category,
        title,
        tamilTitle,
        text,
        status: 'pending_edit',
        targetHymnId: dto.targetHymnId,
        proposedByEmail: actorEmail.trim().toLowerCase(),
        proposedAt: now,
        memorialId: dto.memorialId,
        memorialName: dto.memorialName,
        note,
        updatedAt: now,
      };
      await this.db.put(this.table(), pending);
      await this.notifyCurator(pending, 'correction');
      return { item: pending, appliedImmediately: false };
    }

    if (curator) {
      const item: HymnLibraryItem = {
        hymnId: randomUUID(),
        category: dto.category,
        title,
        tamilTitle,
        text,
        status: 'approved',
        proposedByEmail: actorEmail.trim().toLowerCase(),
        proposedAt: now,
        approvedByEmail: actorEmail.trim().toLowerCase(),
        approvedAt: now,
        memorialId: dto.memorialId,
        memorialName: dto.memorialName,
        note,
        updatedAt: now,
      };
      await this.db.put(this.table(), item);
      return { item, appliedImmediately: true };
    }

    const pending: HymnLibraryItem = {
      hymnId: `pending-${randomUUID()}`,
      category: dto.category,
      title,
      tamilTitle,
      text,
      status: 'pending_new',
      proposedByEmail: actorEmail.trim().toLowerCase(),
      proposedAt: now,
      memorialId: dto.memorialId,
      memorialName: dto.memorialName,
      note,
      updatedAt: now,
    };
    await this.db.put(this.table(), pending);
    await this.notifyCurator(pending, 'new');
    return { item: pending, appliedImmediately: false };
  }

  async approve(
    hymnId: string,
    actorEmail: string,
  ): Promise<HymnLibraryItem> {
    if (!this.isCurator(actorEmail)) {
      throw new ForbiddenException(
        'Only the hymn library curator can approve changes',
      );
    }
    const pending = await this.db.get<HymnLibraryItem>(this.table(), {
      hymnId,
    });
    if (!pending) throw new NotFoundException('Proposal not found');
    if (
      pending.status !== 'pending_new' &&
      pending.status !== 'pending_edit'
    ) {
      throw new ForbiddenException('This item is not awaiting approval');
    }

    const now = new Date().toISOString();

    if (pending.status === 'pending_edit' && pending.targetHymnId) {
      const existing = await this.db.get<HymnLibraryItem>(this.table(), {
        hymnId: pending.targetHymnId,
      });
      if (!existing) throw new NotFoundException('Target hymn missing');
      const updated: HymnLibraryItem = {
        ...existing,
        title: pending.title,
        tamilTitle: pending.tamilTitle ?? existing.tamilTitle,
        text: pending.text,
        category: pending.category,
        updatedAt: now,
        approvedByEmail: actorEmail.trim().toLowerCase(),
        approvedAt: now,
      };
      await this.db.put(this.table(), updated);
      await this.db.put(this.table(), {
        ...pending,
        status: 'approved' as HymnLibraryStatus,
        approvedByEmail: actorEmail.trim().toLowerCase(),
        approvedAt: now,
        updatedAt: now,
      });
      // Keep pending row as audit; mark approved. Prefer deleting to avoid clutter:
      await this.db.delete(this.table(), { hymnId: pending.hymnId });
      return updated;
    }

    const approved: HymnLibraryItem = {
      ...pending,
      hymnId: pending.hymnId.startsWith('pending-')
        ? randomUUID()
        : pending.hymnId,
      status: 'approved',
      approvedByEmail: actorEmail.trim().toLowerCase(),
      approvedAt: now,
      updatedAt: now,
    };
    await this.db.put(this.table(), approved);
    if (approved.hymnId !== pending.hymnId) {
      await this.db.delete(this.table(), { hymnId: pending.hymnId });
    }
    return approved;
  }

  async reject(hymnId: string, actorEmail: string): Promise<{ success: true }> {
    if (!this.isCurator(actorEmail)) {
      throw new ForbiddenException(
        'Only the hymn library curator can reject changes',
      );
    }
    const pending = await this.db.get<HymnLibraryItem>(this.table(), {
      hymnId,
    });
    if (!pending) throw new NotFoundException('Proposal not found');
    if (
      pending.status !== 'pending_new' &&
      pending.status !== 'pending_edit'
    ) {
      throw new ForbiddenException('This item is not awaiting approval');
    }
    await this.db.delete(this.table(), { hymnId });
    return { success: true };
  }

  private async notifyCurator(
    item: HymnLibraryItem,
    kind: 'new' | 'correction',
  ): Promise<void> {
    const publicUrl =
      this.config.get<string>('app.publicUrl') ?? 'https://tamilmarabu.com';
    const reviewPath = `${publicUrl.replace(/\/$/, '')}/dashboard/hymn-library`;
    try {
      await this.ses.sendHymnLibraryReviewEmail(this.curatorEmail(), {
        kind,
        title: item.title,
        category: item.category,
        proposedByEmail: item.proposedByEmail,
        memorialName: item.memorialName,
        note: item.note,
        preview: item.text.slice(0, 400),
        reviewUrl: reviewPath,
      });
    } catch (err) {
      console.error(
        '[HymnLibrary] curator notify failed:',
        err instanceof Error ? err.message : err,
      );
    }
  }
}
