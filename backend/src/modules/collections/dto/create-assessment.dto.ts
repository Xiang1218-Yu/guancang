import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsObject,
  IsDateString,
} from 'class-validator';
import { DamageSeverity } from '../../../entities';

export class CreateAssessmentDto {
  @IsString()
  @IsNotEmpty()
  summary: string;

  @IsString()
  @IsOptional()
  damageDescription?: string;

  @IsEnum(DamageSeverity)
  @IsOptional()
  overallSeverity?: DamageSeverity;

  @IsString()
  @IsOptional()
  structuralCondition?: string;

  @IsString()
  @IsOptional()
  surfaceCondition?: string;

  @IsString()
  @IsOptional()
  previousRestorations?: string;

  @IsString()
  @IsOptional()
  recommendations?: string;

  @IsObject()
  @IsOptional()
  damageAreas?: Record<string, unknown>;

  @IsDateString()
  @IsOptional()
  assessmentDate?: Date;
}
