import { Body, Controller, Post } from '@nestjs/common';
import { TranslateToEnglishDto } from './dto/translate.dto';
import { TranslateService } from './translate.service';

@Controller('translate')
export class TranslateController {
  constructor(private readonly translate: TranslateService) {}

  /** Public — memorial visitors can read Tamil (and other) text in English. */
  @Post()
  translateToEnglish(@Body() dto: TranslateToEnglishDto) {
    return this.translate.toEnglish(dto.text);
  }
}