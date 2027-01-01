import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  TranslateClient,
  TranslateTextCommand,
} from '@aws-sdk/client-translate';
import { isMostlyEnglish } from './text-locale';

const MAX_CHARS = 4500;

@Injectable()
export class TranslateService {
  private client: TranslateClient | null = null;

  private getClient(): TranslateClient {
    if (!this.client) {
      this.client = new TranslateClient({
        region: process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION ?? 'ap-southeast-2',
      });
    }
    return this.client;
  }

  async toEnglish(text: string): Promise<{
    translatedText: string;
    sourceLanguage?: string;
    alreadyEnglish: boolean;
  }> {
    const trimmed = text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    if (!trimmed) {
      return { translatedText: '', alreadyEnglish: true };
    }
    if (isMostlyEnglish(trimmed)) {
      return { translatedText: trimmed, alreadyEnglish: true };
    }

    try {
      const result = await this.getClient().send(
        new TranslateTextCommand({
          Text: trimmed,
          SourceLanguageCode: 'auto',
          TargetLanguageCode: 'en',
        }),
      );
      return {
        translatedText: result.TranslatedText?.trim() ?? '',
        sourceLanguage: result.SourceLanguageCode,
        alreadyEnglish: false,
      };
    } catch {
      throw new ServiceUnavailableException(
        'Translation is unavailable. Check that Amazon Translate is enabled for this AWS account.',
      );
    }
  }
}