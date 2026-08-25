import { IsIn, IsOptional, IsString } from 'class-validator';

export class DecisionDto {
  @IsString()
  @IsIn(['APPROVED', 'REJECTED'])
  decision: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  comment?: string;
}
