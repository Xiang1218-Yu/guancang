import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ConditionLevel } from '../../../entities/enums';

export class CreateConditionReportDto {
  @IsEnum(ConditionLevel, { message: '非法的状况等级' })
  conditionLevel: ConditionLevel;

  @IsString()
  @IsNotEmpty({ message: '状况描述不能为空' })
  findings: string;

  @IsOptional()
  @IsString()
  recommendations?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageKeys?: string[];
}
