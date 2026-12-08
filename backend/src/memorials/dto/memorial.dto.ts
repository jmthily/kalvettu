import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateMemorialDto {
  @IsString()
  fullName!: string;

  @IsOptional() @IsString() tamilName?: string;
  @IsOptional() @IsString() knownAs?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() dateOfPassing?: string;
  @IsOptional() @IsString() biography?: string;
  @IsOptional() @IsString() lifeHistory?: string;
  @IsOptional() @IsString() profilePhotoUrl?: string;
  @IsOptional() @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @Type(() => Number) @IsNumber()
  siblingOrder?: number;
  @IsOptional() @IsEnum(['private', 'family', 'invited', 'public'])
  privacyLevel?: string;
}

export class UpdateMemorialDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() tamilName?: string;
  @IsOptional() @IsString() knownAs?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() dateOfPassing?: string;
  @IsOptional() @IsString() biography?: string;
  @IsOptional() @IsString() lifeHistory?: string;
  @IsOptional() @IsString() profilePhotoUrl?: string;
  @IsOptional() @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @Type(() => Number) @IsNumber()
  siblingOrder?: number;
  @IsOptional() @IsEnum(['private', 'family', 'invited', 'public'])
  privacyLevel?: string;

  // Book view settings
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  bookSectionOrder?: string[];

  @IsOptional()
  @IsEnum(['all', 'selected'])
  bookPhotoMode?: 'all' | 'selected';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  bookSelectedPhotoIds?: string[];

  @IsOptional()
  @IsIn(['profile', 'media', 'none'])
  bookCoverMode?: 'profile' | 'media' | 'none';

  @IsOptional()
  @IsString()
  bookCoverMediaId?: string;

  @IsOptional()
  @IsIn(['sm', 'md', 'lg', 'xl'])
  portraitSize?: 'sm' | 'md' | 'lg' | 'xl';

  @IsOptional()
  @IsIn(['circle', 'square'])
  portraitShape?: 'circle' | 'square';

  @IsOptional()
  @IsBoolean()
  portraitGarland?: boolean;

  @IsOptional()
  @IsIn(['around', 'tray'])
  portraitGesturePlacement?: 'around' | 'tray';

  @IsOptional()
  @IsBoolean()
  portraitRichDecor?: boolean;
}
