import { User } from './user.entity';
import { Collection } from './collection.entity';
import { InspectionImage } from './inspection-image.entity';
import { Assessment } from './assessment.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { PlanPhase } from './plan-phase.entity';
import { ApprovalRequest } from './approval-request.entity';
import { ApprovalStep } from './approval-step.entity';
import { MaterialBatch } from './material-batch.entity';
import { OperationLog } from './operation-log.entity';
import { EnvironmentObservation } from './environment-observation.entity';
import { AuditLog } from './audit-log.entity';
import { EvidenceExport } from './evidence-export.entity';

export const entities = [
  User,
  Collection,
  InspectionImage,
  Assessment,
  RestorationPlan,
  PlanPhase,
  ApprovalRequest,
  ApprovalStep,
  MaterialBatch,
  OperationLog,
  EnvironmentObservation,
  AuditLog,
  EvidenceExport,
];

export {
  User,
  Collection,
  InspectionImage,
  Assessment,
  RestorationPlan,
  PlanPhase,
  ApprovalRequest,
  ApprovalStep,
  MaterialBatch,
  OperationLog,
  EnvironmentObservation,
  AuditLog,
  EvidenceExport,
};
