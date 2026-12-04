import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class UpdateAdminGrantsDto {
  /** Per-memorial page permissions: { [memorialId]: ['memorial'|'family'|'tributes'|'media'] } */
  @IsOptional()
  @IsObject()
  grants?: Record<string, string[]>;

  /** Legacy: memorial IDs with full access to every page. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  memorialIds?: string[];
}
