import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { PlansService } from './plans.service';
import {
  AddPlanMaterialDto,
  CreateOperationLogDto,
  CreatePlanDto,
  CreateStageDto,
  UpdatePlanDto,
  UpdateStageDto,
} from './dto/plan.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';
import { UserRole } from '../../entities/enums';

@Controller('plans')
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  list(@Query('artifactId') artifactId?: string, @Query('status') status?: string) {
    return this.plans.list({ artifactId, status });
  }

  /** 创建修复计划（仅修复师） */
  @Post()
  @Roles(UserRole.RESTORER)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreatePlanDto) {
    return this.plans.create(user, dto);
  }

  @Get(':id')
  detail(
    @Param('id') id: string,
    @Query('envFrom') envFrom?: string,
    @Query('envTo') envTo?: string,
  ) {
    return this.plans.detail(id, { envFrom, envTo });
  }

  /** 编辑计划（仅修复师，仅草稿/退回状态） */
  @Patch(':id')
  @Roles(UserRole.RESTORER)
  update(@Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.plans.update(id, dto);
  }

  @Post(':id/stages')
  @Roles(UserRole.RESTORER)
  addStage(@Param('id') id: string, @Body() dto: CreateStageDto) {
    return this.plans.addStage(id, dto);
  }

  @Patch(':planId/stages/:stageId')
  @Roles(UserRole.RESTORER)
  updateStage(
    @Param('planId') planId: string,
    @Param('stageId') stageId: string,
    @Body() dto: UpdateStageDto,
  ) {
    return this.plans.updateStage(planId, stageId, dto);
  }

  @Delete(':planId/stages/:stageId')
  @Roles(UserRole.RESTORER)
  removeStage(@Param('planId') planId: string, @Param('stageId') stageId: string) {
    return this.plans.removeStage(planId, stageId);
  }

  @Post(':id/materials')
  @Roles(UserRole.RESTORER)
  addMaterial(@Param('id') id: string, @Body() dto: AddPlanMaterialDto, @CurrentUser() user: AuthUser) {
    return this.plans.addMaterial(id, dto, user);
  }

  @Delete(':planId/materials/:planMaterialId')
  @Roles(UserRole.RESTORER)
  removeMaterial(
    @Param('planId') planId: string,
    @Param('planMaterialId') planMaterialId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.plans.removeMaterial(planId, planMaterialId, user);
  }

  /** 提交审批（仅修复师） */
  @Post(':id/submit')
  @Roles(UserRole.RESTORER)
  submit(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.plans.submit(id, user);
  }

  /** 开始执行（仅修复师，计划需已批准） */
  @Post(':id/start')
  @Roles(UserRole.RESTORER)
  start(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.plans.start(id, user);
  }

  /** 完成计划（仅修复师，计划需执行中） */
  @Post(':id/complete')
  @Roles(UserRole.RESTORER)
  complete(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.plans.complete(id, user);
  }

  /** 记录修复操作（仅修复师，计划需执行中） */
  @Post(':id/operations')
  @Roles(UserRole.RESTORER)
  addOperation(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateOperationLogDto) {
    return this.plans.addOperation(id, user, dto);
  }
}
