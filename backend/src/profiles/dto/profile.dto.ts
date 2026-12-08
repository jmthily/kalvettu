import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateProfileDto {
  @IsEnum(['living', 'memorial', 'ancestor'])
  profileType!: string;

  @IsString()
  fullName!: string;

  @IsOptional() @IsString() tamilName?: string;
  @IsOptional() @IsString() sinhalaName?: string;
  @IsOptional() @IsString() knownAs?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() countryOfBirth?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() dateOfPassing?: string;
  @IsOptional() @IsString() shortBio?: string;
  @IsOptional() @IsString() lifeHistory?: string;
  @IsOptional() @IsString() migrationStory?: string;
  @IsOptional() @IsString() education?: string;
  @IsOptional() @IsString() career?: string;
  @IsOptional() @IsString() marriageFamilyLife?: string;
  @IsOptional() @IsString() communityContribution?: string;
  @IsOptional() @IsString() favouriteSayings?: string;
  @IsOptional() @IsString() lifeLessons?: string;
  @IsOptional() @IsString() blessings?: string;
  @IsOptional() @IsString() profilePhotoUrl?: string;
  @IsOptional() @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @IsNumber()
  siblingOrder?: number;
  @IsOptional() @IsEnum(['private', 'family', 'invited', 'public'])
  privacyLevel?: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() tamilName?: string;
  @IsOptional() @IsString() sinhalaName?: string;
  @IsOptional() @IsString() knownAs?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() countryOfBirth?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() dateOfPassing?: string;
  @IsOptional() @IsString() shortBio?: string;
  @IsOptional() @IsString() lifeHistory?: string;
  @IsOptional() @IsString() migrationStory?: string;
  @IsOptional() @IsString() education?: string;
  @IsOptional() @IsString() career?: string;
  @IsOptional() @IsString() marriageFamilyLife?: string;
  @IsOptional() @IsString() communityContribution?: string;
  @IsOptional() @IsString() favouriteSayings?: string;
  @IsOptional() @IsString() lifeLessons?: string;
  @IsOptional() @IsString() blessings?: string;
  @IsOptional() @IsString() profilePhotoUrl?: string;
  @IsOptional() @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @IsNumber()
  siblingOrder?: number;
  @IsOptional() @IsEnum(['private', 'family', 'invited', 'public'])
  privacyLevel?: string;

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
