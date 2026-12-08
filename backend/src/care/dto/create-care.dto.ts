import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const CARE_GESTURE_VALUES = [
  'candle',
  'flowers',
  'prayer',
  'incense',
  'lamp',
  'leaves',
  'garland',
] as const;

export type CareGestureValue = (typeof CARE_GESTURE_VALUES)[number];

export class CreateCareDto {
  /** Use IsIn (not IsEnum with an array) — class-validator IsEnum expects a TS enum object. */
  @IsIn([...CARE_GESTURE_VALUES])
  gesture!: CareGestureValue;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;
}
