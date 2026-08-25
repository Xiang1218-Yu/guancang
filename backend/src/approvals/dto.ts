import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApprovalDecision } from '../common/enums';

export class DecisionDto {
  @IsEnum(ApprovalDecision)
  decision: ApprovalDecision; // approve | reject | return

  @IsOptional()
  @IsString()
  comment?: string;
}
