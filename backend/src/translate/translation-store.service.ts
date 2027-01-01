import { Injectable, Logger } from '@nestjs/common';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { isoNow } from '../common/utils';
import { hashTranslationSource } from './text-hash';

export type TranslationSourceKind = 'auto' | 'manual';

export type EnglishTranslationRecord = {
  scope: string;
  lang: 'en';
  sourceTextHash: string;
  translatedText: string;
  sourceLanguage?: string;
  alreadyEnglish: boolean;
  source?: TranslationSourceKind;
  updatedBy?: string;
  updatedAt: string;
};

@Injectable()
export class TranslationStoreService {
  private readonly logger = new Logger(TranslationStoreService.name);

  constructor(private readonly db: DynamoDbService) {}

  private table() {
    return this.db.table('translations');
  }

  async get(
    scope: string,
    sourceText: string,
  ): Promise<EnglishTranslationRecord | null> {
    const sourceTextHash = hashTranslationSource(sourceText);
    try {
      const row = await this.db.get<EnglishTranslationRecord>(this.table(), {
        scope,
        lang: 'en',
      });
      if (!row || row.sourceTextHash !== sourceTextHash) return null;
      return row;
    } catch (err) {
      this.logger.warn(
        `Could not read translation cache for ${scope}: ${String(err)}`,
      );
      return null;
    }
  }

  async putAuto(
    scope: string,
    sourceText: string,
    data: {
      translatedText: string;
      sourceLanguage?: string;
      alreadyEnglish: boolean;
    },
  ): Promise<void> {
    const sourceTextHash = hashTranslationSource(sourceText);
    try {
      const existing = await this.db.get<EnglishTranslationRecord>(
        this.table(),
        { scope, lang: 'en' },
      );
      if (existing?.source === 'manual') return;
    } catch {
      /* proceed with write */
    }
    const record: EnglishTranslationRecord = {
      scope,
      lang: 'en',
      sourceTextHash,
      translatedText: data.translatedText,
      sourceLanguage: data.sourceLanguage,
      alreadyEnglish: data.alreadyEnglish,
      source: 'auto',
      updatedAt: isoNow(),
    };
    try {
      await this.db.put(this.table(), record);
    } catch (err) {
      this.logger.warn(
        `Could not save translation cache for ${scope}: ${String(err)}`,
      );
    }
  }

  async putManual(
    scope: string,
    sourceText: string,
    translatedText: string,
    updatedBy?: string,
  ): Promise<void> {
    const sourceTextHash = hashTranslationSource(sourceText);
    const trimmed = translatedText.replace(/\s+/g, ' ').trim();
    const record: EnglishTranslationRecord = {
      scope,
      lang: 'en',
      sourceTextHash,
      translatedText: trimmed,
      alreadyEnglish: false,
      source: 'manual',
      updatedBy,
      updatedAt: isoNow(),
    };
    try {
      await this.db.put(this.table(), record);
    } catch (err) {
      this.logger.warn(
        `Could not save manual translation for ${scope}: ${String(err)}`,
      );
      throw err;
    }
  }

  async deleteForScope(scope: string): Promise<void> {
    try {
      await this.db.delete(this.table(), { scope, lang: 'en' });
    } catch (err) {
      this.logger.warn(
        `Could not delete translation for ${scope}: ${String(err)}`,
      );
      throw err;
    }
  }
}