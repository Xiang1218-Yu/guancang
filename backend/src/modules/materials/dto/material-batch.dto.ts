import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateMaterialBatchDto {
  @IsString()
  @IsNotEmpty({ message: '材料名称不能为空' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: '材料类型不能为空' })
  materialType: string;

  @IsString()
  @IsNotEmpty({ message: '批次号不能为空' })
  batchNo: string;

  @IsOptional()
  @IsString()
  supplier?: string;

  @IsOptional()
  @IsDateString({}, { message: 'producedAt 需为日期格式' })
  producedAt?: string;

  @IsOptional()
  @IsDateString({}, { message: 'expiresAt 需为日期格式' })
  expiresAt?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
