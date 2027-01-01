import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';

export type RelationshipGroup = 'parent' | 'spouse' | 'sibling' | 'child' | 'other';

export class CreatePersonDto {
  @IsString()
  fullName!: string;

  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsString() relationshipLabel!: string;
  @IsOptional() @IsString() relationshipType?: string;
  @IsOptional()
  @IsEnum(['parent', 'spouse', 'sibling', 'child', 'other'])
  relationshipGroup?: RelationshipGroup;
  @IsOptional() @Type(() => Number) @IsNumber() sortOrder?: number;
  @IsOptional()
  @IsEnum(['deceased', 'partner'])
  parentSide?: 'deceased' | 'partner';
  @IsOptional()
  @IsEnum(['father', 'mother'])
  parentRole?: 'father' | 'mother';
  @IsOptional() @IsString() parentPersonId?: string;
  @IsOptional() @IsString() spousePersonId?: string;
  @IsOptional()
  @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsBoolean() isLiving?: boolean;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() photoUrl?: string;
  @IsOptional() @IsString() linkedMemorialId?: string;
  @IsOptional() @IsString() linkedMemorialSlug?: string;
  @IsOptional() @IsString() treeTier?: string;
}

export class UpdatePersonDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() relationshipLabel?: string;
  @IsOptional() @IsString() relationshipType?: string;
  @IsOptional()
  @IsEnum(['parent', 'spouse', 'sibling', 'child', 'other'])
  relationshipGroup?: RelationshipGroup;
  @IsOptional() @Type(() => Number) @IsNumber() sortOrder?: number;
  @IsOptional()
  @IsEnum(['deceased', 'partner'])
  parentSide?: 'deceased' | 'partner';
  @IsOptional()
  @IsEnum(['father', 'mother'])
  parentRole?: 'father' | 'mother';
  @IsOptional() @IsString() parentPersonId?: string;
  @IsOptional() @IsString() spousePersonId?: string;
  @IsOptional()
  @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsBoolean() isLiving?: boolean;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() photoUrl?: string;
  @IsOptional() @IsString() linkedMemorialId?: string | null;
  @IsOptional() @IsString() linkedMemorialSlug?: string | null;
  @IsOptional() @IsString() treeTier?: string;
}

export class ReorderPeopleDto {
  @IsEnum(['parent', 'spouse', 'sibling', 'child', 'other'])
  relationshipGroup!: RelationshipGroup;

  @IsArray()
  @IsString({ each: true })
  personIds!: string[];
}

export class BulkDeletePeopleDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(5000)
  @IsString({ each: true })
  personIds!: string[];
}
