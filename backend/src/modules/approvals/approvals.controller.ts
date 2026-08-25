import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { DecideDto } from './dto/decide.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';
import { UserRole } from '../../entities/enums';

@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
    @Query('mine') mine?: string,
  ) {
    return this.approvals.list(user, { status, mine });
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.approvals.detail(id);
  }

  /** 审批决策（仅管理员/委员会角色可进入，具体步骤角色在服务内校验） */
  @Post(':id/decide')
  @Roles(UserRole.REGISTRAR, UserRole.COMMITTEE)
  decide(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: DecideDto) {
    return this.approvals.decide(user, id, dto);
  }
}
