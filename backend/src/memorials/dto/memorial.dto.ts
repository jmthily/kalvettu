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
import { Transform, Type } from 'class-transformer';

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

export class CreateMemorialDto {
  @IsString()
  fullName!: string;

  /** Family admin email — receives full dashboard access when the memorial is created. */
  @IsOptional()
  @IsEmail()
  primaryAdminEmail?: string;

  @IsOptional() @IsString() tamilName?: string;
  @IsOptional() @IsString() knownAs?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() dateOfPassing?: string;
  @IsOptional() @IsString() biography?: string;
  @IsOptional() @IsString() lifeHistory?: string;
  @IsOptional() @IsString() profilePhotoUrl?: string;
  /** IANA timezone e.g. Australia/Sydney — keeps calendar dates consistent worldwide. */
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @Type(() => Number) @IsNumber()
  siblingOrder?: number;
  @IsOptional() @IsEnum(['private', 'family', 'invited', 'public'])
  privacyLevel?: string;

  @IsOptional() @IsIn(['free', 'family', 'kalvettu', 'legacy'])
  plan?: 'free' | 'family' | 'kalvettu' | 'legacy';

  @IsOptional()
  @IsIn(['active', 'pending_payment', 'past_due', 'cancelled'])
  planStatus?: 'active' | 'pending_payment' | 'past_due' | 'cancelled';

  @IsOptional() @IsIn(['free', 'stripe', 'bank_transfer', 'card_manual'])
  paymentMethod?: 'free' | 'stripe' | 'bank_transfer' | 'card_manual';

  @IsOptional() @IsIn(['annual', 'one_time'])
  billingInterval?: 'annual' | 'one_time';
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
  /** IANA timezone e.g. Australia/Sydney. */
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsEnum(['male', 'female', 'other'])
  gender?: 'male' | 'female' | 'other';
  @IsOptional() @Type(() => Number) @IsNumber()
  siblingOrder?: number;
  @IsOptional() @IsEnum(['private', 'family', 'invited', 'public'])
  privacyLevel?: string;

  @IsOptional()
  @IsIn(['private', 'public'])
  mediaVisibility?: 'private' | 'public';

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

  /** Print / online book tributes: include all approved, or a selected ordered list. */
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

  /** Kalvettu book chapters (Tamil / English). */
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

  /** Structured Kalvettu book design & chapters config (covers, thithi venba, thothirappadalkal, oorchirappu, etc.). */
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
}
