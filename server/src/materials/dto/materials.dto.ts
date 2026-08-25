import { IsArray, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateMaterialBatchDto {
  @IsString()
  collectionId: string;

  @IsOptional()
  @IsString()
  planId?: string;

  @IsString()
  name: string;

  @IsString()
  batchNo: string;

  @IsOptional()
  @IsString()
  manufacturer?: string;

  @IsOptional()
  @IsString()
  specification?: string;

  @IsNumber()
  quantity: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  receivedDate?: string;

  @IsOptional()
  @IsString()
  usedDate?: string;

  @IsOptional()
  @IsString()
  safetyNote?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateOperationLogDto {
  @IsString()
  collectionId: string;

  @IsOptional()
  @IsString()
  planId?: string;

  @IsOptional()
  @IsString()
  phaseId?: string;

  @IsString()
  title: string;

  @IsString()
  description: string;

  @IsOptional()
  @IsArray()
  materialBatchIds?: string[];

  @IsString()
  operatedAt: string;
}
