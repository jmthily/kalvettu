import { IsString, MaxLength } from 'class-validator';

export class TranslateToEnglishDto {
  @IsString()
  @MaxLength(5000)
  text!: string;
}