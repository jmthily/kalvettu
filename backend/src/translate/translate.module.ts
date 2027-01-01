import { Module } from '@nestjs/common';
import { TranslateController } from './translate.controller';
import { TranslateService } from './translate.service';
import { TranslationStoreService } from './translation-store.service';

@Module({
  controllers: [TranslateController],
  providers: [TranslateService, TranslationStoreService],
  exports: [TranslateService],
})
export class TranslateModule {}