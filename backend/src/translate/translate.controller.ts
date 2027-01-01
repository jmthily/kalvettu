import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TranslateToEnglishDto } from './dto/translate.dto';
import {
  ClearManualTranslationDto,
  SaveManualTranslationDto,
} from './dto/manual-translation.dto';
import { TranslateService } from './translate.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';

@Controller('translate')
export class TranslateController {
  constructor(private readonly translate: TranslateService) {}

  /** Returns stored English when scope + current text still match (short text). */
  @Get()
  getCachedQuery(
    @Query('scope') scope: string,
    @Query('text') text: string,
  ) {
    return this.translate.getCached(scope ?? '', text ?? '');
  }

  /** POST lookup for long biography / tribute HTML plain text. */
  @Post('cached')
  getCached(@Body() dto: TranslateToEnglishDto) {
    return this.translate.getCached(dto.scope ?? '', dto.text);
  }

  /** Translates once, stores when scope is provided, returns cache on later calls. */
  @Post()
  translateToEnglish(@Body() dto: TranslateToEnglishDto) {
    return this.translate.toEnglish(dto.text, dto.scope);
  }

  /** Admin: save family-provided English (used before auto-translate on the public page). */
  @Put('manual')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  saveManual(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: SaveManualTranslationDto,
  ) {
    return this.translate.saveManualTranslation(
      dto.memorialId,
      dto.scope,
      dto.text,
      dto.translatedText,
      user.sub,
    );
  }

  @Delete('manual')
  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  clearManual(@Body() dto: ClearManualTranslationDto) {
    return this.translate.clearManualTranslation(dto.memorialId, dto.scope);
  }
}