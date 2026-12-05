import { IsString } from 'class-validator';

export class CareActionDto {
  @IsString()
  memorialId!: string;
}
