import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCareDto {
  @IsEnum([
    'candle',
    'flowers',
    'prayer',
    'incense',
    'lamp',
    'leaves',
    'garland',
  ])
  gesture!:
    | 'candle'
    | 'flowers'
    | 'prayer'
    | 'incense'
    | 'lamp'
    | 'leaves'
    | 'garland';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;
}
