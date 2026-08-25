import { User, UserRole } from './user.entity';
import { Collection, CollectionStatus } from './collection.entity';
import { CollectionImage, ImageType } from './collection-image.entity';
import { ConditionAssessment, DamageSeverity } from './condition-assessment.entity';
import { RestorationPlan, PlanStatus } from './restoration-plan.entity';
import { RestorationStep, StepStatus } from './restoration-step.entity';
import { Approval, ApprovalDecision, ApprovalStage } from './approval.entity';
import { Material } from './material.entity';
import { MaterialUsage } from './material-usage.entity';
import { OperationLog, OperationType } from './operation-log.entity';
import { EnvironmentObservation } from './environment-observation.entity';
import { AuditLog, AuditAction } from './audit-log.entity';

export const entities = [
  User,
  Collection,
  CollectionImage,
  ConditionAssessment,
  RestorationPlan,
  RestorationStep,
  Approval,
  Material,
  MaterialUsage,
  OperationLog,
  EnvironmentObservation,
  AuditLog,
];

export {
  User,
  UserRole,
  Collection,
  CollectionStatus,
  CollectionImage,
  ImageType,
  ConditionAssessment,
  DamageSeverity,
  RestorationPlan,
  PlanStatus,
  RestorationStep,
  StepStatus,
  Approval,
  ApprovalDecision,
  ApprovalStage,
  Material,
  MaterialUsage,
  OperationLog,
  OperationType,
  EnvironmentObservation,
  AuditLog,
  AuditAction,
};
