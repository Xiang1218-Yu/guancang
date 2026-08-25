import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Collection } from '../database/entities/collection.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { ApprovalStep } from '../database/entities/approval-step.entity';
import { Approval } from '../database/entities/approval.entity';
import { MaterialBatch } from '../database/entities/material-batch.entity';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { EvidenceExport } from '../database/entities/evidence-export.entity';
import { ReviewRecord } from '../database/entities/review-record.entity';
import { AuditLog } from '../database/entities/audit-log.entity';
import { OverviewService } from './overview.service';
import { OverviewController } from './overview.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      RestorationPlan,
      ApprovalStep,
      Approval,
      MaterialBatch,
      EnvironmentObservation,
      EvidenceExport,
      ReviewRecord,
      AuditLog,
    ]),
  ],
  controllers: [OverviewController],
  providers: [OverviewService],
})
export class OverviewModule {}
