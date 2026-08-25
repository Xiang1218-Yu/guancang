import { IsOptional, IsUUID } from 'class-validator';

export class CreateEvidenceExportDto {
  @IsUUID('4', { message: 'artifactId 必须为合法 UUID' })
  artifactId: string;

  @IsOptional()
  @IsUUID('4', { message: 'planId 必须为合法 UUID' })
  planId?: string;
}
