import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/enums';
import { User } from '../database/entities/user.entity';
import { DecisionDto } from './dto/decision.dto';

@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  // 当前登录用户的审批队列
  @Get('queue')
  queue(@CurrentUser() user: User) {
    return this.approvalsService.queue(user);
  }

  @Get()
  list(@Query('collectionId') collectionId?: string, @Query('planId') planId?: string) {
    return this.approvalsService.findAll({ collectionId, planId });
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.approvalsService.findOne(id);
  }

  // 审批决定（批准 / 退回），服务端事务落库
  @Post('steps/:stepId/decision')
  @Roles(UserRole.MANAGER, UserRole.COMMITTEE)
  decide(
    @Param('stepId') stepId: string,
    @Body() dto: DecisionDto,
    @CurrentUser() user: User,
  ) {
    return this.approvalsService.decide(stepId, dto, user);
  }
}
