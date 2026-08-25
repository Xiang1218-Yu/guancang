import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateReviewDto {
  @IsString()
  collectionId: string;

  @IsString()
  planId: string;

  @IsString()
  reviewDate: string;

  @IsBoolean()
  newDamageFound: boolean;

  @IsOptional()
  @IsString()
  damageDescription?: string;

  @IsString()
  conclusion: string;

  @IsOptional()
  @IsArray()
  linkedEnvironmentIds?: string[];
}
