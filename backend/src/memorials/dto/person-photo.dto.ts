import { IsNumber, IsString } from 'class-validator';

export class PersonPhotoPresignDto {
  @IsString()
  contentType!: string;

  @IsNumber()
  fileSize!: number;

  @IsString()
  fileExtension!: string;
}

export class PersonPhotoConfirmDto {
  @IsString()
  fileKey!: string;
}
