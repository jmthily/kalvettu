import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class RequestMediaAccessDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  name?: string;

  /** Required on the first request. Returning approved visitors may omit this. */
  @IsOptional()
  @IsIn(['family', 'friend'])
  visitorType?: 'family' | 'friend';

  /** Required for friends: which family-tree person they are linked to. */
  @IsOptional()
  @IsString()
  linkedPersonId?: string;
}

export class UpdateMediaAccessDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsIn(['pending', 'approved', 'denied'])
  status?: 'pending' | 'approved' | 'denied';

  @IsOptional()
  @IsString()
  @MinLength(1)
  linkedPersonId?: string;
}

export class UpdateMediaVisibilityDto {
  @IsIn(['private', 'public'])
  mediaVisibility!: 'private' | 'public';
}
