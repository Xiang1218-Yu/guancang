import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsInt,
  ValidateNested,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PhaseStatus, UserRole } from '../common/enums';

export class PhaseDto {
  @IsOptional() @IsString() id?: string;
  @IsInt() sequence: number;
  @IsString() @IsNotEmpty() name: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() method?: string;
  @IsOptional() @IsString() plannedMaterials?: string;
  @IsOptional() @IsInt() estimatedDays?: number;
  @IsOptional() @IsEnum(PhaseStatus) status?: PhaseStatus;
}

export class CreatePlanDto {
  @IsString() @IsNotEmpty() collectionId: string;
  @IsString() @IsNotEmpty() title: string;
  @IsOptional() @IsString() objective?: string;
  @IsOptional() @IsString() rationale?: string;
  @IsOptional() @IsString() assessmentId?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PhaseDto)
  phases?: PhaseDto[];
}

export class UpdatePlanDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() objective?: string;
  @IsOptional() @IsString() rationale?: string;
  @IsOptional() @IsString() assessmentId?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PhaseDto)
  phases?: PhaseDto[];
}

export class SubmitPlanDto {
  @IsOptional() @IsString() note?: string;
  /** 审批链角色顺序，默认 [manager, committee] */
  @IsOptional() @IsArray() @IsEnum(UserRole, { each: true })
  approverRoles?: UserRole[];
}
