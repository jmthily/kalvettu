import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import type { HomeVisitThanksTemplate } from '../../common/types';

export const HOME_VISIT_THANKS_TEMPLATES = [
  'visit',
  'food',
  'both',
] as const satisfies readonly HomeVisitThanksTemplate[];

export class SendVisitThanksDto {
  @IsEmail()
  toEmail!: string;

  @IsString()
  @MaxLength(200)
  visitorName!: string;

  @IsIn(HOME_VISIT_THANKS_TEMPLATES)
  template!: HomeVisitThanksTemplate;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  personalNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  familySignOff?: string;
}