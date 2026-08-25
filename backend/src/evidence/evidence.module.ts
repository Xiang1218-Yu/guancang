import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Collection,
  InspectionImage,
  Assessment,
  RestorationPlan,
  ApprovalRequest,
  MaterialBatch,
  OperationLog,
  EnvironmentObservation,
  EvidenceExport,
} from '../entities';
import { EvidenceService } from './evidence.service';
import { EvidenceController } from './evidence.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      InspectionImage,
      Assessment,
      RestorationPlan,
      ApprovalRequest,
      MaterialBatch,
      OperationLog,
      EnvironmentObservation,
      EvidenceExport,
    ]),
  ],
  providers: [EvidenceService],
  controllers: [EvidenceController],
  exports: [EvidenceService],
})
export class EvidenceModule {}
