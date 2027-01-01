import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  TranslateClient,
  TranslateTextCommand,
} from '@aws-sdk/client-translate';
import { isMostlyEnglish } from './text-locale';
import { TranslationStoreService } from './translation-store.service';
import { memorialIdFromTranslationScope } from './translation-scope.util';

const MAX_CHARS = 4500;

type CachedPayload = {
  translatedText: string;
  sourceLanguage?: string;
  alreadyEnglish: boolean;
  cached: boolean;
  manual?: boolean;
};

@Injectable()
export class TranslateService {
  private readonly logger = new Logger(TranslateService.name);
  private client: TranslateClient | null = null;

  constructor(private readonly store: TranslationStoreService) {}

  private getClient(): TranslateClient {
    if (!this.client) {
      this.client = new TranslateClient({
        region:
          process.env.AWS_REGION ??
          process.env.AWS_DEFAULT_REGION ??
          'ap-southeast-2',
      });
    }
    return this.client;
  }

  private rowToCached(row: Awaited<ReturnType<TranslationStoreService['get']>>) {
    if (!row) return null;
    return {
      translatedText: row.translatedText,
      sourceLanguage: row.sourceLanguage,
      alreadyEnglish: row.alreadyEnglish,
      cached: true,
      manual: row.source === 'manual',
    } satisfies CachedPayload;
  }

  async getCached(scope: string, text: string): Promise<CachedPayload> {
    const trimmed = text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    if (!trimmed || !scope.trim()) {
      return { translatedText: '', alreadyEnglish: true, cached: false };
    }
    if (isMostlyEnglish(trimmed)) {
      return {
        translatedText: trimmed,
        alreadyEnglish: true,
        cached: true,
      };
    }
    const row = await this.store.get(scope.trim(), trimmed);
    const mapped = this.rowToCached(row);
    if (!mapped) {
      return { translatedText: '', alreadyEnglish: false, cached: false };
    }
    return mapped;
  }

  assertScopeForMemorial(scope: string, memorialId: string) {
    const fromScope = memorialIdFromTranslationScope(scope);
    if (!fromScope || fromScope !== memorialId) {
      throw new BadRequestException('Translation scope does not match memorial');
    }
  }

  async saveManualTranslation(
    memorialId: string,
    scope: string,
    sourceText: string,
    translatedText: string,
    updatedBy?: string,
  ) {
    const cacheScope = scope.trim();
    this.assertScopeForMemorial(cacheScope, memorialId);
    const trimmedSource = sourceText.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    const trimmedEnglish = translatedText.replace(/\s+/g, ' ').trim();
    if (!trimmedSource) {
      throw new BadRequestException('Source text is required');
    }
    if (!trimmedEnglish) {
      throw new BadRequestException('English translation is required');
    }
    await this.store.putManual(
      cacheScope,
      trimmedSource,
      trimmedEnglish,
      updatedBy,
    );
    return { success: true as const, manual: true as const };
  }

  async clearManualTranslation(memorialId: string, scope: string) {
    const cacheScope = scope.trim();
    this.assertScopeForMemorial(cacheScope, memorialId);
    await this.store.deleteForScope(cacheScope);
    return { success: true as const };
  }

  async toEnglish(text: string, scope?: string): Promise<CachedPayload> {
    const trimmed = text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    const cacheScope = scope?.trim();
    if (!trimmed) {
      return { translatedText: '', alreadyEnglish: true, cached: false };
    }
    if (isMostlyEnglish(trimmed)) {
      const result = {
        translatedText: trimmed,
        alreadyEnglish: true,
        cached: false,
      };
      if (cacheScope) {
        await this.store.putAuto(cacheScope, trimmed, {
          translatedText: trimmed,
          alreadyEnglish: true,
        });
      }
      return { ...result, cached: Boolean(cacheScope) };
    }

    if (cacheScope) {
      const row = await this.store.get(cacheScope, trimmed);
      if (row) {
        return this.rowToCached(row)!;
      }
    }

    try {
      const result = await this.getClient().send(
        new TranslateTextCommand({
          Text: trimmed,
          SourceLanguageCode: 'auto',
          TargetLanguageCode: 'en',
        }),
      );
      const payload = {
        translatedText: result.TranslatedText?.trim() ?? '',
        sourceLanguage: result.SourceLanguageCode,
        alreadyEnglish: false,
        cached: false,
      };
      if (cacheScope) {
        await this.store.putAuto(cacheScope, trimmed, {
          translatedText: payload.translatedText,
          sourceLanguage: payload.sourceLanguage,
          alreadyEnglish: false,
        });
      }
      return payload;
    } catch (err) {
      this.logger.error(
        `Amazon Translate failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw new ServiceUnavailableException(
        'Translation is unavailable. Enable Amazon Translate in this AWS region and allow translate:TranslateText on the API role. Create the KalvettuTranslations DynamoDB table to keep saved English text.',
      );
    }
  }
}