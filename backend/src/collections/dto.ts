import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsArray,
} from 'class-validator';
import { CollectionStatus, ImageKind } from '../common/enums';

export class CreateCollectionDto {
  @IsString()
  @IsNotEmpty()
  accessionNumber: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() era?: string;
  @IsOptional() @IsString() material?: string;
  @IsOptional() @IsString() dimensions?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() description?: string;
}

export class UpdateCollectionDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() era?: string;
  @IsOptional() @IsString() material?: string;
  @IsOptional() @IsString() dimensions?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsEnum(CollectionStatus) status?: CollectionStatus;
}

export class ImageMetaDto {
  @IsOptional() @IsEnum(ImageKind) kind?: ImageKind;
  @IsOptional() @IsString() caption?: string;
  @IsOptional() @IsString() phaseId?: string;
}

export class CreateAssessmentDto {
  @IsString() @IsNotEmpty() title: string;
  @IsOptional() @IsString() summary?: string;
  @IsOptional() @IsArray() conditions?: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    location: string;
    note?: string;
  }>;
  @IsOptional() @IsString() riskLevel?: 'low' | 'medium' | 'high';
  @IsOptional() @IsArray() imageIds?: string[];
}
