import { IsNumber, IsString } from 'class-validator';

export class ProfilePhotoPresignDto {
  @IsString()
  contentType!: string;

  @IsNumber()
  fileSize!: number;

  @IsString()
  fileExtension!: string;
}

export class ProfilePhotoConfirmDto {
  @IsString()
  fileKey!: string;
}
