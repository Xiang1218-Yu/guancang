import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Collection,
  RestorationPlan,
  RestorationStep,
  Approval,
  AuditLog,
  OperationLog,
  MaterialUsage,
  Material,
  EnvironmentObservation,
  ConditionAssessment,
  CollectionImage,
} from '../../entities';
import { EvidenceController } from './evidence.controller';
import { EvidenceService } from './evidence.service';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      RestorationPlan,
      RestorationStep,
      Approval,
      AuditLog,
      OperationLog,
      MaterialUsage,
      Material,
      EnvironmentObservation,
      ConditionAssessment,
      CollectionImage,
    ]),
    StorageModule,
  ],
  controllers: [EvidenceController],
  providers: [EvidenceService],
  exports: [EvidenceService],
})
export class EvidenceModule {}
