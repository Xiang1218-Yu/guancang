import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsDateString,
  IsUUID,
} from 'class-validator';
import { CollectionStatus } from '../../../entities';

export class CreateCollectionDto {
  @IsString()
  @IsNotEmpty()
  accessionNumber: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  dynasty?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsOptional()
  material?: string;

  @IsString()
  @IsOptional()
  dimensions?: string;

  @IsEnum(CollectionStatus)
  @IsOptional()
  status?: CollectionStatus;

  @IsString()
  @IsOptional()
  location?: string;

  @IsDateString()
  @IsOptional()
  acquisitionDate?: Date;

  @IsUUID()
  @IsOptional()
  managerId?: string;
}
