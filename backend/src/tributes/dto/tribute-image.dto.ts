import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString } from 'class-validator';

export class TributeImagePresignDto {
  @IsString()
  contentType!: string;

  @Type(() => Number)
  @IsNumber()
  fileSize!: number;

  @IsString()
  fileExtension!: string;

  /**
   * Optional — server also infers from contentType so audio/webm and
   * video/webm still work if this field is missing or wrong.
   */
  @IsOptional()
  @IsIn(['photo', 'video', 'audio'])
  mediaType?: 'photo' | 'video' | 'audio';
}

export class TributeImageConfirmDto {
  @IsString()
  fileKey!: string;
}
