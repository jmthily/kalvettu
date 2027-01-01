import { IsBoolean, IsEmail, IsOptional } from 'class-validator';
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

export class TransferMemorialOwnerDto {
  @IsEmail()
  newOwnerEmail!: string;

  /** When true, remove this memorial from the previous primary admin's grants. */
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  revokePreviousOwner?: boolean;
}