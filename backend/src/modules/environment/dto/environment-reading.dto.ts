import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateEnvironmentReadingDto {
  @IsOptional()
  @IsUUID('4', { message: 'artifactId 必须为合法 UUID' })
  artifactId?: string;

  @IsString()
  @IsNotEmpty({ message: '观测位置不能为空' })
  location: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: '温度必须为数字' })
  temperature?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: '湿度必须为数字' })
  humidity?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: '光照度必须为数字' })
  lightLux?: number;

  @IsOptional()
  @IsString()
  note?: string;
}
