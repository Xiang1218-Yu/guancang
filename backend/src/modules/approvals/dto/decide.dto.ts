import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApprovalDecision } from '../../../entities/enums';

export class DecideDto {
  @IsEnum(ApprovalDecision, { message: '非法的审批决策' })
  decision: ApprovalDecision;

  @IsOptional()
  @IsString()
  comment?: string;
}
