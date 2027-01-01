import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

function toOptionalBoolean({ value }: { value: unknown }): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  return value as boolean;
}

export class UpdateHomeVisitDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  visitorNames?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'visitDate must be YYYY-MM-DD',
  })
  visitDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @IsOptional()
  @IsEmail()
  visitorEmail?: string;

  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  visitedHome?: boolean;

  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  sharedFood?: boolean;
}