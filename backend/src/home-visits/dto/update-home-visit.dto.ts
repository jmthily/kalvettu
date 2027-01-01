import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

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
}