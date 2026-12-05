import { IsArray, IsBoolean, IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateEventDto {
  @IsOptional()
  @IsEnum(['day_31', 'death_anniversary', 'birthday_remembrance', 'custom'])
  eventType?: 'day_31' | 'death_anniversary' | 'birthday_remembrance' | 'custom';

  @IsOptional()
  @IsString()
  @MaxLength(140)
  title?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5)
  startTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5)
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  reminderNote?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  guestEmails?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  importantGuestEmails?: string[];

  @IsOptional()
  @IsBoolean()
  autoRemindersEnabled?: boolean;
}
