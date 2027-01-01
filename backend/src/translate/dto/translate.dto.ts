import { IsOptional, IsString, MaxLength } from 'class-validator';

export class TranslateToEnglishDto {
  @IsString()
  @MaxLength(5000)
  text!: string;

  /** Stable key, e.g. memorial:{id}:biography or tribute:{profileId}:{tributeId} */
  @IsOptional()
  @IsString()
  @MaxLength(240)
  scope?: string;
}