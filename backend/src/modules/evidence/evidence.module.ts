import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EvidenceExport } from '../../entities/evidence-export.entity';
import { Artifact } from '../../entities/artifact.entity';
import { InspectionImage } from '../../entities/inspection-image.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { OperationLog } from '../../entities/operation-log.entity';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { EvidenceService } from './evidence.service';
import { EvidenceController } from './evidence.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EvidenceExport,
      Artifact,
      InspectionImage,
      ConditionReport,
      RestorationPlan,
      PlanStage,
      PlanMaterial,
      OperationLog,
      ApprovalTask,
      ApprovalStep,
      EnvironmentReading,
    ]),
  ],
  providers: [EvidenceService],
  controllers: [EvidenceController],
})
export class EvidenceModule {}
