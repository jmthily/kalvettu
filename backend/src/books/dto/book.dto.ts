import { IsNumber, IsString, MaxLength, Min } from 'class-validator';

export class PresignBookPdfDto {
  @IsString()
  @MaxLength(255)
  fileName!: string;

  @IsString()
  contentType!: string;

  @IsNumber()
  @Min(1)
  fileSize!: number;
}

export class ConfirmBookPdfDto {
  @IsString()
  bookId!: string;

  @IsString()
  versionId!: string;

  @IsString()
  @MaxLength(255)
  fileName!: string;

  @IsNumber()
  @Min(1)
  fileSize!: number;
}
