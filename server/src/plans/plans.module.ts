import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { PlanPhase } from '../database/entities/plan-phase.entity';
import { PlanVersion } from '../database/entities/plan-version.entity';
import { Approval } from '../database/entities/approval.entity';
import { ApprovalStep } from '../database/entities/approval-step.entity';
import { Collection } from '../database/entities/collection.entity';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([RestorationPlan, PlanPhase, PlanVersion, Approval, ApprovalStep, Collection]),
    CommonModule,
  ],
  controllers: [PlansController],
  providers: [PlansService],
  exports: [PlansService, TypeOrmModule],
})
export class PlansModule {}
