import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';

export class SendReminderDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  recipients?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;
}
