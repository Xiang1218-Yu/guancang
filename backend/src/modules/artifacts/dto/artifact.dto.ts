import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { ArtifactStatus, ImageKind } from '../../../entities/enums';

export class CreateArtifactDto {
  @IsString()
  @IsNotEmpty({ message: '藏品编号不能为空' })
  accessionNo: string;

  @IsString()
  @IsNotEmpty({ message: '藏品名称不能为空' })
  name: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  period?: string;

  @IsOptional()
  @IsString()
  material?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateArtifactDto extends PartialType(CreateArtifactDto) {
  @IsOptional()
  @IsEnum(ArtifactStatus, { message: '非法的藏品状态' })
  status?: ArtifactStatus;
}

/** 上传检查影像时的表单字段 */
export class UploadImageDto {
  @IsOptional()
  @IsEnum(ImageKind, { message: '非法的影像类型' })
  kind?: ImageKind;

  @IsOptional()
  @IsString()
  note?: string;
}
