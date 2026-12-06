import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import type { FamilyEditInclude } from '../../common/types';

export class SendFamilyEditorInviteDto {
  @IsEmail()
  email!: string;

  /** Tree person the invitee may edit (e.g. aunt). */
  @IsString()
  rootPersonId!: string;

  @IsOptional()
  @IsEnum(['person', 'person_and_children'])
  include?: FamilyEditInclude;

  /** Convenience alias — when true, include = person_and_children. */
  @IsOptional()
  @IsBoolean()
  includeChildren?: boolean;

  @IsOptional()
  @IsString()
  inviteeName?: string;
}
