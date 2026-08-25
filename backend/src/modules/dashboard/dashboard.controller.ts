import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  getStats() {
    return this.dashboardService.getStats();
  }

  @Get('trends')
  getMonthlyTrends() {
    return this.dashboardService.getMonthlyTrends();
  }

  @Get('role/:role')
  getRoleDashboard(@Param('role') role: string, @Req() req: any) {
    return this.dashboardService.getRoleDashboard(role, req.user.id);
  }
}
