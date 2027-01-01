import { IsString, MaxLength } from 'class-validator';

export class SaveManualTranslationDto {
  @IsString()
  @MaxLength(120)
  memorialId!: string;

  @IsString()
  @MaxLength(240)
  scope!: string;

  @IsString()
  @MaxLength(5000)
  text!: string;

  @IsString()
  @MaxLength(5000)
  translatedText!: string;
}

export class ClearManualTranslationDto {
  @IsString()
  @MaxLength(120)
  memorialId!: string;

  @IsString()
  @MaxLength(240)
  scope!: string;
}