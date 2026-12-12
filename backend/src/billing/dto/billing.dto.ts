import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class ComplimentaryGrantDto {
  @IsIn(['free', 'family', 'kalvettu', 'legacy'])
  planId!: 'free' | 'family' | 'kalvettu' | 'legacy';

  @IsString()
  @MinLength(3)
  reason!: string;

  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}

export class GrandfatherMigrationDto {
  @IsOptional()
  dryRun?: boolean;
}

export class CreateUpgradeQuoteDto {
  @IsIn(['family', 'kalvettu', 'legacy'])
  toPlan!: 'family' | 'kalvettu' | 'legacy';

  @IsOptional()
  @IsIn(['annual', 'one_time'])
  billingInterval?: 'annual' | 'one_time';
}
