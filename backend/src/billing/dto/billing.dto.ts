import {
  ArrayMaxSize,
  IsArray,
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

export class PackageRecommendationDto {
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  productIds!: string[];

  @IsOptional()
  @IsIn(['annual', 'one_time'])
  billingInterval?: 'annual' | 'one_time';
}

export class StandaloneCheckoutDto {
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  productIds!: string[];
}

export class CreateCheckoutDto {
  @IsIn(['package', 'standalone', 'upgrade'])
  kind!: 'package' | 'standalone' | 'upgrade';

  @IsOptional()
  @IsIn(['free', 'family', 'kalvettu', 'legacy'])
  planId?: 'free' | 'family' | 'kalvettu' | 'legacy';

  @IsOptional()
  @IsIn(['annual', 'one_time'])
  billingInterval?: 'annual' | 'one_time';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  productIds?: string[];

  @IsOptional()
  @IsString()
  quoteId?: string;
}
