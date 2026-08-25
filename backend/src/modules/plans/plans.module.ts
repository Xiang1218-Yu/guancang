import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { OperationLog } from '../../entities/operation-log.entity';
import { Artifact } from '../../entities/artifact.entity';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RestorationPlan,
      PlanStage,
      PlanMaterial,
      MaterialBatch,
      OperationLog,
      Artifact,
      ApprovalTask,
      ApprovalStep,
      ConditionReport,
      EnvironmentReading,
    ]),
  ],
  providers: [PlansService],
  controllers: [PlansController],
})
export class PlansModule {}
