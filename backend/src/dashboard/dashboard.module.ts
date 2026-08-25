import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Collection,
  RestorationPlan,
  ApprovalRequest,
  MaterialBatch,
  EnvironmentObservation,
  AuditLog,
} from '../entities';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      RestorationPlan,
      ApprovalRequest,
      MaterialBatch,
      EnvironmentObservation,
      AuditLog,
    ]),
  ],
  providers: [DashboardService],
  controllers: [DashboardController],
})
export class DashboardModule {}
