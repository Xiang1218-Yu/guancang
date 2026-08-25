import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EvidenceExport } from '../database/entities/evidence-export.entity';
import { Collection } from '../database/entities/collection.entity';
import { InspectionImage } from '../database/entities/inspection-image.entity';
import { ConditionReport } from '../database/entities/condition-report.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { PlanVersion } from '../database/entities/plan-version.entity';
import { MaterialBatch } from '../database/entities/material-batch.entity';
import { OperationLog } from '../database/entities/operation-log.entity';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { ReviewRecord } from '../database/entities/review-record.entity';
import { AuditLog } from '../database/entities/audit-log.entity';
import { EvidenceService } from './evidence.service';
import { EvidenceController } from './evidence.controller';
import { StorageModule } from '../storage/storage.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EvidenceExport,
      Collection,
      InspectionImage,
      ConditionReport,
      RestorationPlan,
      PlanVersion,
      MaterialBatch,
      OperationLog,
      EnvironmentObservation,
      ReviewRecord,
      AuditLog,
    ]),
    StorageModule,
    CommonModule,
  ],
  controllers: [EvidenceController],
  providers: [EvidenceService],
})
export class EvidenceModule {}
