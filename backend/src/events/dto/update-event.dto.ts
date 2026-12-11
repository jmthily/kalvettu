import { IsArray, IsBoolean, IsDateString, IsEnum, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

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
  @MaxLength(8)
  startTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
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

  @IsOptional()
  @IsBoolean()
  venueSignInEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  venueLat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  venueLng?: number;

  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(5000)
  venueRadiusMeters?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  venueKnownToOptions?: string[];
}
