import { IsInt, IsString, Max, MaxLength, Min } from 'class-validator';

export class HomeVisitPhotoPresignDto {
  @IsString()
  @MaxLength(120)
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(50 * 1024 * 1024)
  fileSize!: number;

  @IsString()
  @MaxLength(12)
  fileExtension!: string;
}

export class HomeVisitPhotoConfirmDto {
  @IsString()
  @MaxLength(512)
  fileKey!: string;
}

export class HomeVisitPhotoRemoveDto {
  @IsString()
  @MaxLength(512)
  fileKey!: string;
}