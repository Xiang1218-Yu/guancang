import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsInt,
  IsDateString,
  IsObject,
  IsNumber,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { RestorationPlansService } from './restoration-plans.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PlanStatus, StepStatus, OperationType, UserRole } from '../../entities';

class CreatePlanDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsString()
  objective?: string;

  @IsOptional()
  @IsString()
  riskAssessment?: string;

  @IsOptional()
  @IsString()
  expectedOutcome?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  expectedEndDate?: string;

  @IsString()
  collectionId: string;
}

class UpdatePlanDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsString()
  objective?: string;

  @IsOptional()
  @IsEnum(PlanStatus)
  status?: PlanStatus;

  @IsOptional()
  @IsString()
  riskAssessment?: string;

  @IsOptional()
  @IsString()
  expectedOutcome?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  expectedEndDate?: string;

  @IsOptional()
  @IsDateString()
  completedDate?: string;
}

class CreateStepDto {
  @IsInt()
  @Min(0)
  orderIndex: number;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  technique?: string;

  @IsOptional()
  @IsString()
  tools?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  phase?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

class UpdateStepDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  technique?: string;

  @IsOptional()
  @IsString()
  tools?: string;

  @IsOptional()
  @IsEnum(StepStatus)
  status?: StepStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  phase?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

class CreateLogDto {
  @IsEnum(OperationType)
  operationType: OperationType;

  @IsString()
  description: string;

  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  stepId?: string;
}

class ListPlansQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @IsOptional()
  @IsEnum(PlanStatus)
  status?: PlanStatus;

  @IsOptional()
  @IsString()
  collectionId?: string;

  @IsOptional()
  @IsString()
  keyword?: string;
}

@Controller('restoration-plans')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RestorationPlansController {
  constructor(private readonly plansService: RestorationPlansService) {}

  @Get()
  list(@Query() query: ListPlansQueryDto, @Req() req: any) {
    return this.plansService.list(query, req.user.id);
  }

  @Get('collection/:collectionId/history')
  history(@Param('collectionId') collectionId: string) {
    return this.plansService.getHistory(collectionId);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.plansService.detail(id);
  }

  @Post()
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  create(@Body() dto: CreatePlanDto, @Req() req: any) {
    return this.plansService.create(dto, req.user.id);
  }

  @Patch(':id')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.plansService.update(id, dto);
  }

  @Post(':id/submit')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  submit(@Param('id') id: string, @Req() req: any) {
    return this.plansService.submit(id, req.user.id, req.ip, req.headers['user-agent']);
  }

  @Post(':id/start')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  start(@Param('id') id: string, @Req() req: any) {
    return this.plansService.start(id, req.user.id);
  }

  @Post(':id/complete')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  complete(@Param('id') id: string, @Req() req: any) {
    return this.plansService.complete(id, req.user.id);
  }

  @Post(':id/resubmit')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  resubmit(@Param('id') id: string, @Req() req: any) {
    return this.plansService.resubmit(id, req.user.id, req.ip, req.headers['user-agent']);
  }

  @Post(':id/steps')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  addStep(@Param('id') id: string, @Body() dto: CreateStepDto) {
    return this.plansService.addStep(id, dto);
  }

  @Patch(':id/steps/:stepId')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  updateStep(
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Body() dto: UpdateStepDto,
  ) {
    return this.plansService.updateStep(id, stepId, dto);
  }

  @Delete(':id/steps/:stepId')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  deleteStep(@Param('id') id: string, @Param('stepId') stepId: string) {
    return this.plansService.deleteStep(id, stepId);
  }

  @Post(':id/steps/:stepId/start')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  startStep(
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Req() req: any,
  ) {
    return this.plansService.startStep(id, stepId, req.user.id);
  }

  @Post(':id/steps/:stepId/complete')
  @Roles(UserRole.RESTORER, UserRole.ADMIN)
  completeStep(
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Req() req: any,
  ) {
    return this.plansService.completeStep(id, stepId, req.user.id);
  }

  @Post(':id/logs')
  @Roles(UserRole.RESTORER, UserRole.ADMIN, UserRole.COLLECTION_MANAGER)
  addLog(
    @Param('id') id: string,
    @Body() dto: CreateLogDto,
    @Req() req: any,
  ) {
    return this.plansService.addLog(id, dto, req.user.id);
  }

  @Get(':id/logs')
  listLogs(@Param('id') id: string) {
    return this.plansService.listLogs(id);
  }
}
