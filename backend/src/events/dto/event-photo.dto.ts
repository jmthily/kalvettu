import { IsString, IsNumber } from 'class-validator';

export class EventPhotoPresignDto {
  @IsString()
  contentType!: string;

  @IsNumber()
  fileSize!: number;

  @IsString()
  fileExtension!: string;
}

export class EventPhotoConfirmDto {
  @IsString()
  fileKey!: string;
}

export class EventPhotoRemoveDto {
  @IsString()
  fileKey!: string;
}
