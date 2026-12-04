import { IsArray, IsEmail, IsObject, IsOptional, IsString } from 'class-validator';

export class InviteAdminDto {
  @IsEmail()
  email!: string;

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
