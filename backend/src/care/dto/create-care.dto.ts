import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';

/** Allowed care gestures — validated in the controller (not via IsEnum/IsIn). */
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

export function isCareGestureValue(value: unknown): value is CareGestureValue {
  return (
    typeof value === 'string' &&
    (CARE_GESTURE_VALUES as readonly string[]).includes(value)
  );
}

/**
 * Soft DTO: do not use @IsEnum/@IsIn here.
 * class-validator @IsEnum([...array]) rejects every value (empty enum keys),
 * which produced: "gesture must be one of the following values:" with nothing listed.
 * Whitelist is enforced in CareController.
 */
export class CreateCareDto {
  /** Single gesture (legacy). */
  @IsOptional()
  @IsString()
  gesture?: string;

  /** One or more gestures in a single submit. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  gestures?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;
}
