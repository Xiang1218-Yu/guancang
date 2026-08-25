import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApprovalsService } from './approvals.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ApprovalDecision, ApprovalStage, UserRole } from '../../entities';

class DecideDto {
  @IsEnum(ApprovalDecision)
  decision: ApprovalDecision;

  @IsOptional()
  @IsString()
  comments?: string;

  @IsOptional()
  @IsString()
  conditions?: string;
}

class QueueQueryDto {
  @IsOptional()
  @IsEnum(ApprovalStage)
  stage?: ApprovalStage;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}

@Controller('approvals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get('queue')
  getQueue(@Query() query: QueueQueryDto) {
    return this.approvalsService.getQueue(
      query.stage,
      query.page ?? 1,
      query.pageSize ?? 20,
    );
  }

  @Get('plan/:planId')
  getApprovalsByPlan(@Param('planId', ParseUUIDPipe) planId: string) {
    return this.approvalsService.getApprovalsByPlan(planId);
  }

  @Get('audit/plan/:planId')
  getAuditTrail(@Param('planId', ParseUUIDPipe) planId: string) {
    return this.approvalsService.getAuditTrail(planId);
  }

  @Get(':id')
  getApprovalById(@Param('id', ParseUUIDPipe) id: string) {
    return this.approvalsService.getApprovalById(id);
  }

  @Post('plan/:planId/request')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  requestApproval(
    @Param('planId', ParseUUIDPipe) planId: string,
    @Req() req: any,
  ) {
    return this.approvalsService.requestApproval(
      planId,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );
  }

  @Post(':id/decide')
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecideDto,
    @Req() req: any,
  ) {
    return this.approvalsService.decide(
      id,
      body.decision,
      body.comments,
      body.conditions,
      req.user.id,
      req.user.roles,
      req.ip,
      req.headers['user-agent'],
    );
  }
}
