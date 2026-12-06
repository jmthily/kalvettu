import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';

export class TributeImagePresignDto {
  @IsString()
  contentType!: string;

  @IsNumber()
  fileSize!: number;

  @IsString()
  fileExtension!: string;

  /** Defaults to photo for backwards compatibility. */
  @IsOptional()
  @IsEnum(['photo', 'video', 'audio'])
  mediaType?: 'photo' | 'video' | 'audio';
}

export class TributeImageConfirmDto {
  @IsString()
  fileKey!: string;
}
