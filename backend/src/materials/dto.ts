import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsArray,
  IsDateString,
} from 'class-validator';

export class CreateMaterialDto {
  @IsString() @IsNotEmpty() batchNumber: string;
  @IsString() @IsNotEmpty() name: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() supplier?: string;
  @IsOptional() @IsString() specification?: string;
  @IsOptional() @IsDateString() productionDate?: string;
  @IsOptional() @IsDateString() expiryDate?: string;
  @IsOptional() @IsNumber() quantity?: number;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsString() note?: string;
}

export class CreateOperationLogDto {
  @IsString() @IsNotEmpty() collectionId: string;
  @IsOptional() @IsString() planId?: string;
  @IsOptional() @IsString() phaseId?: string;
  @IsString() @IsNotEmpty() action: string;
  @IsOptional() @IsString() detail?: string;
  @IsString() @IsNotEmpty() performedAt: string;
  @IsOptional() @IsArray() materialBatchIds?: string[];
  @IsOptional() @IsArray() materialUsage?: Array<{
    batchId: string;
    quantity: number;
    unit: string;
  }>;
  @IsOptional() @IsArray() imageIds?: string[];
}
