import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';

const CATEGORIES = [
  'thevaram',
  'thiruvasagam',
  'panchapuranam',
  'vinayagarThuthi',
  'vinayagarAgaval',
  'thiruvasagamSivapuranam',
  'thirumurugatruppadai',
  'sakalakalavalliMalai',
  'skanthaSashtiKavasam',
  'general',
] as const;

export class ProposeHymnDto {
  @IsIn(CATEGORIES)
  category!: (typeof CATEGORIES)[number];

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  tamilTitle?: string;

  @IsString()
  @MinLength(1)
  text!: string;

  /** When set, this is a correction to an existing approved hymn. */
  @IsOptional()
  @IsString()
  targetHymnId?: string;

  @IsOptional()
  @IsString()
  memorialId?: string;

  @IsOptional()
  @IsString()
  memorialName?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
