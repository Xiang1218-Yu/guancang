import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { DecisionDto } from './dto';
import { Roles } from '../common/decorators';
import { ApprovalStatus, UserRole } from '../common/enums';
import { CurrentUser, AuthUser } from '../common/current-user.decorator';

@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly service: ApprovalsService) {}

  @Get()
  queue(
    @Query('role') role?: UserRole,
    @Query('status') status?: ApprovalStatus,
  ) {
    return this.service.queue(role, status);
  }

  @Get('by-collection/:collectionId')
  history(@Param('collectionId') collectionId: string) {
    return this.service.historyByCollection(collectionId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post(':id/decide')
  @Roles(UserRole.MANAGER, UserRole.COMMITTEE)
  decide(
    @Param('id') id: string,
    @Body() dto: DecisionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.decide(id, dto, user);
  }
}
