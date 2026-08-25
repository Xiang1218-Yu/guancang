import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreatePlanDto {
  @IsUUID('4', { message: 'artifactId 必须为合法 UUID' })
  artifactId: string;

  @IsString()
  @IsNotEmpty({ message: '计划标题不能为空' })
  title: string;

  @IsString()
  @IsNotEmpty({ message: '修复目标不能为空' })
  objective: string;
}

/** 仅允许修改标题与目标 */
export class UpdatePlanDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: '计划标题不能为空' })
  title?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: '修复目标不能为空' })
  objective?: string;
}

export class CreateStageDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sequence?: number;

  @IsString()
  @IsNotEmpty({ message: '阶段名称不能为空' })
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  method?: string;

  @IsOptional()
  @IsDateString({}, { message: 'plannedStart 需为日期格式' })
  plannedStart?: string;

  @IsOptional()
  @IsDateString({}, { message: 'plannedEnd 需为日期格式' })
  plannedEnd?: string;
}

export class UpdateStageDto extends PartialType(CreateStageDto) {}

export class AddPlanMaterialDto {
  @IsUUID('4', { message: 'materialBatchId 必须为合法 UUID' })
  materialBatchId: string;

  @IsOptional()
  @IsUUID('4', { message: 'stageId 必须为合法 UUID' })
  stageId?: string;

  @Type(() => Number)
  @IsNumber({}, { message: '用量必须为数字' })
  @Min(0.0001, { message: '用量必须大于 0' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: '计量单位不能为空' })
  unit: string;
}

export class CreateOperationLogDto {
  @IsOptional()
  @IsUUID('4', { message: 'stageId 必须为合法 UUID' })
  stageId?: string;

  @IsString()
  @IsNotEmpty({ message: '操作内容不能为空' })
  action: string;

  @IsOptional()
  @IsString()
  detail?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageKeys?: string[];
}
