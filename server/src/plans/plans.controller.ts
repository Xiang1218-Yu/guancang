import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { PlansService } from './plans.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/enums';
import { User } from '../database/entities/user.entity';
import { SubmitPlanDto, UpsertPlanDto } from './dto/plan.dto';

@Controller('plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  list(@Query('collectionId') collectionId?: string, @Query('status') status?: string) {
    return this.plansService.findAll({ collectionId, status });
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.plansService.findOne(id);
  }

  // 不可变版本快照列表
  @Get(':id/versions')
  versions(@Param('id') id: string) {
    return this.plansService.findVersions(id);
  }

  @Post()
  @Roles(UserRole.RESTORER)
  create(@Body() dto: UpsertPlanDto, @CurrentUser() user: User) {
    return this.plansService.create(dto, user);
  }

  @Patch(':id')
  @Roles(UserRole.RESTORER)
  update(@Param('id') id: string, @Body() dto: UpsertPlanDto, @CurrentUser() user: User) {
    return this.plansService.update(id, dto, user);
  }

  @Post(':id/submit')
  @Roles(UserRole.RESTORER)
  submit(@Param('id') id: string, @Body() dto: SubmitPlanDto, @CurrentUser() user: User) {
    return this.plansService.submit(id, dto || {}, user);
  }
}
