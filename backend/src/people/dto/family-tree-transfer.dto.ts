import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { RelationshipGroup } from './person.dto';

/** One person in a portable family-tree export (ids remapped on import). */
export class FamilyTreeExportPersonDto {
  @IsString()
  tempId!: string;

  @IsString()
  fullName!: string;

  @IsString()
  relationshipLabel!: string;

  @IsOptional()
  @IsEnum(['parent', 'spouse', 'sibling', 'child', 'other'])
  relationshipGroup?: RelationshipGroup;

  @IsOptional()
  @IsEnum(['deceased', 'partner'])
  parentSide?: 'deceased' | 'partner';

  @IsOptional()
  @IsEnum(['father', 'mother'])
  parentRole?: 'father' | 'mother';

  @IsOptional() @IsString() parentTempId?: string | null;
  @IsOptional() @IsString() spouseTempId?: string | null;

  @IsOptional()
  @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';

  @IsOptional() @Type(() => Number) @IsNumber() sortOrder?: number;
  @IsOptional() @IsString() dateOfBirth?: string | null;
  @IsOptional() @IsBoolean() isLiving?: boolean;
  @IsOptional() @IsString() notes?: string | null;
  @IsOptional() @IsString() email?: string | null;
  @IsOptional() @IsString() phone?: string | null;
  @IsOptional() @IsString() linkedMemorialId?: string | null;
  @IsOptional() @IsString() linkedMemorialSlug?: string | null;

  /** Row on the standard Kalvettu tree (parents → couple → siblings → descendants). */
  @IsOptional() @IsString() treeTier?: string;
}

export class FamilyTreeExportSourceDto {
  @IsString()
  memorialId!: string;

  @IsString()
  fullName!: string;

  @IsOptional()
  @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';

  @IsOptional() @Type(() => Number) @IsNumber() siblingOrder?: number;
}

/** Portable family tree file (download / upload between memorials). */
export class FamilyTreeExportDto {
  @Type(() => Number)
  @IsNumber()
  version!: number;

  @IsString()
  exportedAt!: string;

  @ValidateNested()
  @Type(() => FamilyTreeExportSourceDto)
  sourceMemorial!: FamilyTreeExportSourceDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FamilyTreeExportPersonDto)
  people!: FamilyTreeExportPersonDto[];
}

export class ImportFamilyTreeDto {
  @ValidateNested()
  @Type(() => FamilyTreeExportDto)
  tree!: FamilyTreeExportDto;

  /** merge = append; replace = delete existing people first */
  @IsOptional()
  @IsEnum(['merge', 'replace'])
  mode?: 'merge' | 'replace';
}

export class ImportFamilyTreeFromMemorialDto {
  @IsOptional()
  @IsString()
  anchorTempId?: string;

  /** Optional branch filter: that person, partner, and descendants. Omit to import the confirmed selection. */
  @IsOptional()
  @IsString()
  branchTempId?: string;

  @IsOptional()
  @IsEnum(['merge', 'replace'])
  mode?: 'merge' | 'replace';

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportFamilyPersonMappingDto)
  mappings?: ImportFamilyPersonMappingDto[];
}

export class ImportFamilyPersonMappingDto {
  @IsString()
  tempId!: string;

  @IsBoolean()
  include!: boolean;

  @IsOptional()
  @IsEnum(['parent', 'spouse', 'sibling', 'child', 'other'])
  relationshipGroup?: RelationshipGroup;

  @IsOptional()
  @IsString()
  relationshipLabel?: string;
}
