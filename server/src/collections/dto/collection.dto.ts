import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCollectionDto {
  @IsString()
  @MaxLength(64)
  accessionNo: string;

  @IsString()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  period?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  dimensions?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  conditionSummary?: string;
}

export class UpdateCollectionDto extends CreateCollectionDto {}

export class CreateConditionReportDto {
  @IsString()
  assessedDate: string;

  @IsString()
  grade: string;

  @IsString()
  conditionDetail: string;

  @IsOptional()
  @IsString()
  recommendation?: string;

  @IsOptional()
  imageIds?: string[];
}
