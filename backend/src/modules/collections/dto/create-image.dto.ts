import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ImageType } from '../../../entities';

export class CreateImageDto {
  @IsString()
  @IsNotEmpty()
  filename: string;

  @IsString()
  @IsNotEmpty()
  originalName: string;

  @IsString()
  @IsOptional()
  mimeType?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  size?: number;

  @IsEnum(ImageType)
  @IsOptional()
  imageType?: ImageType;

  @IsString()
  @IsOptional()
  caption?: string;

  @IsString()
  @IsOptional()
  url?: string;

  @IsString()
  @IsOptional()
  storageKey?: string;
}
