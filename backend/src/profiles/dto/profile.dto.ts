import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { Transform } from 'class-transformer';

function toOptionalBoolean({ value }: { value: unknown }): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true' || value === 1 || value === '1') {
    return true;
  }
  if (value === false || value === 'false' || value === 0 || value === '0') {
    return false;
  }
  return value as boolean;
}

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
  @IsOptional() @IsString() timezone?: string;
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

  @IsOptional() @IsIn(['private', 'public'])
  mediaVisibility?: 'private' | 'public';

  @IsOptional() @IsIn(['free', 'family', 'kalvettu', 'legacy'])
  plan?: 'free' | 'family' | 'kalvettu' | 'legacy';

  @IsOptional()
  @IsIn(['active', 'pending_payment', 'past_due', 'cancelled'])
  planStatus?: 'active' | 'pending_payment' | 'past_due' | 'cancelled';

  @IsOptional() @IsIn(['free', 'stripe', 'bank_transfer', 'card_manual'])
  paymentMethod?: 'free' | 'stripe' | 'bank_transfer' | 'card_manual';

  @IsOptional() @IsIn(['annual', 'one_time'])
  billingInterval?: 'annual' | 'one_time';

  @IsOptional() @IsString() planSelectedAt?: string;
  @IsOptional() @IsString() planActivatedAt?: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsEmail() primaryAdminEmail?: string;
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() tamilName?: string;
  @IsOptional() @IsString() sinhalaName?: string;
  @IsOptional() @IsString() knownAs?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() countryOfBirth?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() dateOfPassing?: string;
  @IsOptional() @IsString() timezone?: string;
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

  @IsOptional() @IsIn(['private', 'public'])
  mediaVisibility?: 'private' | 'public';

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
  @IsEnum(['all', 'selected'])
  bookTributeMode?: 'all' | 'selected';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  bookTributeIds?: string[];

  @IsOptional()
  @IsIn(['profile', 'media', 'none'])
  bookCoverMode?: 'profile' | 'media' | 'none';

  @IsOptional()
  @IsString()
  bookCoverMediaId?: string;

  @IsOptional()
  @IsString()
  bookCoverBottomMediaId?: string;

  @IsOptional()
  @IsString()
  bookSamarpanam?: string;

  @IsOptional()
  @IsString()
  bookPanchapuranam?: string;

  @IsOptional()
  @IsString()
  bookSivapuranam?: string;

  @IsOptional()
  @IsString()
  bookMudivurai?: string;

  @IsOptional()
  @IsString()
  bookNanriNavilal?: string;

  @IsOptional()
  @IsObject()
  bookConfig?: Record<string, unknown>;

  @IsOptional()
  @IsIn(['sm', 'md', 'lg', 'xl'])
  portraitSize?: 'sm' | 'md' | 'lg' | 'xl';

  @IsOptional()
  @IsIn(['circle', 'oval', 'square', 'rectangle'])
  portraitShape?: 'circle' | 'oval' | 'square' | 'rectangle';

  @IsOptional()
  @IsIn(['ornate', 'medium', 'plain'])
  portraitFrameStyle?: 'ornate' | 'medium' | 'plain';

  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  portraitGarland?: boolean;

  @IsOptional()
  @IsIn(['none', 'thin', 'thick', 'exact'])
  portraitGarlandStyle?: 'none' | 'thin' | 'thick' | 'exact';

  @IsOptional()
  @IsIn(['around', 'tray'])
  portraitGesturePlacement?: 'around' | 'tray';

  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  portraitRichDecor?: boolean;

  @IsOptional()
  @IsIn(['maroon', 'black'])
  portraitBackdrop?: 'maroon' | 'black';

  @IsOptional() @IsIn(['free', 'family', 'kalvettu', 'legacy'])
  plan?: 'free' | 'family' | 'kalvettu' | 'legacy';

  @IsOptional()
  @IsIn(['active', 'pending_payment', 'past_due', 'cancelled'])
  planStatus?: 'active' | 'pending_payment' | 'past_due' | 'cancelled';

  @IsOptional() @IsIn(['free', 'stripe', 'bank_transfer', 'card_manual'])
  paymentMethod?: 'free' | 'stripe' | 'bank_transfer' | 'card_manual';

  @IsOptional() @IsIn(['annual', 'one_time'])
  billingInterval?: 'annual' | 'one_time';

  @IsOptional() @IsString() planSelectedAt?: string;
  @IsOptional() @IsString() planActivatedAt?: string;
}
