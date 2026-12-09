import { IsArray, IsIn, IsOptional, IsString } from 'class-validator';

export class CreateTributeDto {
  @IsString()
  name!: string;

  @IsOptional() @IsString() relationship?: string;

  @IsOptional() @IsString() location?: string;

  @IsString()
  message!: string;
}

export class TributeActionDto {
  @IsString()
  memorialId!: string;
}

export class ReorderTributesDto {
  @IsArray()
  @IsString({ each: true })
  tributeIds!: string[];
}

export class UpdateTributeDto {
  @IsString()
  memorialId!: string;

  @IsOptional() @IsString() name?: string;

  @IsOptional() @IsString() relationship?: string;

  @IsOptional() @IsString() location?: string;

  @IsOptional() @IsString() message?: string;
}

export class ReactTributeDto {
  @IsIn(['like', 'prayer'])
  kind!: 'like' | 'prayer';
}
