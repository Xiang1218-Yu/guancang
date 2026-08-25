import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { Artifact } from '../../entities/artifact.entity';
import { ApprovalsService } from './approvals.service';
import { ApprovalsController } from './approvals.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([ApprovalTask, ApprovalStep, RestorationPlan, PlanStage, PlanMaterial, Artifact]),
  ],
  providers: [ApprovalsService],
  controllers: [ApprovalsController],
})
export class ApprovalsModule {}
