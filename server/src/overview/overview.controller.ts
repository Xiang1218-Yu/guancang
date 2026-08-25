import { Controller, Get } from '@nestjs/common';
import { OverviewService } from './overview.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { User } from '../database/entities/user.entity';

@Controller('overview')
export class OverviewController {
  constructor(private readonly overviewService: OverviewService) {}

  @Get()
  stats(@CurrentUser() user: User) {
    return this.overviewService.stats(user);
  }
}
