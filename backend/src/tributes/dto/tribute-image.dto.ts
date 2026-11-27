import { IsNumber, IsString } from 'class-validator';

export class TributeImagePresignDto {
  @IsString()
  contentType!: string;

  @IsNumber()
  fileSize!: number;

  @IsString()
  fileExtension!: string;
}

export class TributeImageConfirmDto {
  @IsString()
  fileKey!: string;
}
