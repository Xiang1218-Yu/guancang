import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ConditionReportsService } from './condition-reports.service';
import { CreateConditionReportDto } from './dto/condition-report.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';
import { UserRole } from '../../entities/enums';

/** 状况评估接口，挂在藏品路径下 */
@Controller('artifacts/:id/condition-reports')
export class ConditionReportsController {
  constructor(private readonly reports: ConditionReportsService) {}

  @Get()
  list(@Param('id') id: string) {
    return this.reports.list(id);
  }

  /** 创建状况评估（仅修复师） */
  @Post()
  @Roles(UserRole.RESTORER)
  create(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateConditionReportDto) {
    return this.reports.create(id, user, dto);
  }
}
