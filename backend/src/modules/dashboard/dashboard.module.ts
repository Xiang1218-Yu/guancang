import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Collection,
  RestorationPlan,
  Approval,
  Material,
  OperationLog,
  EnvironmentObservation,
  ConditionAssessment,
  User,
} from '../../entities';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      RestorationPlan,
      Approval,
      Material,
      OperationLog,
      EnvironmentObservation,
      ConditionAssessment,
      User,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
