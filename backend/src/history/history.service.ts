import { Injectable, Logger } from '@nestjs/common';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import type { HistoryRecord } from '../common/types';
import { isoNow, newId } from '../common/utils';

type RecordInput = Omit<HistoryRecord, 'historyId' | 'createdAt'>;

/**
 * Audit history per memorial. Writes are best-effort: if the
 * KalvettuHistory table has not been created yet, edits still succeed
 * and history simply stays empty until the table exists.
 */
@Injectable()
export class HistoryService {
  private readonly logger = new Logger(HistoryService.name);

  constructor(private readonly db: DynamoDbService) {}

  private table() {
    return this.db.table('history');
  }

  async record(entry: RecordInput): Promise<void> {
    try {
      const now = isoNow();
      const record: HistoryRecord = {
        ...entry,
        historyId: `${now}_${newId()}`,
        createdAt: now,
      };
      await this.db.put(this.table(), record);
    } catch (err) {
      this.logger.warn(
        `Could not write history for memorial ${entry.memorialId}: ${String(err)}`,
      );
    }
  }

  async list(memorialId: string): Promise<HistoryRecord[]> {
    try {
      const items = await this.db.query<HistoryRecord>(this.table(), {
        KeyConditionExpression: 'memorialId = :mid',
        ExpressionAttributeValues: { ':mid': memorialId },
        ScanIndexForward: false,
      });
      return items;
    } catch (err) {
      this.logger.warn(
        `Could not read history for memorial ${memorialId}: ${String(err)}`,
      );
      return [];
    }
  }
}
