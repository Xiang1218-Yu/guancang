export type Role = 'RESTORER' | 'REGISTRAR' | 'COMMITTEE';

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export type ArtifactStatus = 'IN_STORAGE' | 'UNDER_ASSESSMENT' | 'IN_RESTORATION' | 'RESTORED' | string;

export interface Artifact {
  id: string;
  accessionNo: string;
  name: string;
  category?: string | null;
  period?: string | null;
  material?: string | null;
  location?: string | null;
  description?: string | null;
  status: ArtifactStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
}

export type ImageKind = 'INSPECTION' | 'BEFORE' | 'DURING' | 'AFTER' | 'DAMAGE' | string;

export interface InspectionImage {
  id: string;
  objectKey: string;
  kind: ImageKind;
  note?: string | null;
  createdAt?: string;
  uploadedByName?: string | null;
}

export type ConditionLevel = 'GOOD' | 'FAIR' | 'POOR' | 'CRITICAL';

export interface ConditionReport {
  id: string;
  artifactId: string;
  conditionLevel: ConditionLevel;
  findings: string;
  recommendations?: string | null;
  imageKeys?: string[] | null;
  authorName?: string | null;
  createdAt: string;
}

export interface ArtifactDetail extends Artifact {
  latestConditionReport?: ConditionReport | null;
  images?: InspectionImage[];
  plans?: PlanSummary[];
}

export type PlanStatus =
  | 'DRAFT'
  | 'IN_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'RETURNED'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export interface PlanSummary {
  id: string;
  artifactId: string;
  artifactName?: string;
  version: number;
  title: string;
  status: PlanStatus;
  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlanStage {
  id: string;
  sequence: number;
  name: string;
  description?: string | null;
  method?: string | null;
  plannedStart?: string | null;
  plannedEnd?: string | null;
}

export interface PlanMaterial {
  id: string;
  materialBatchId: string;
  materialName: string;
  batchNo: string;
  materialType: string;
  stageId?: string | null;
  quantity: number;
  unit: string;
}

export interface OperationLog {
  id: string;
  stageId?: string | null;
  operatorName?: string | null;
  action: string;
  detail?: string | null;
  imageKeys?: string[] | null;
  createdAt: string;
}

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RETURNED' | string;
export type Decision = 'APPROVE' | 'REJECT' | 'RETURN';

export interface ApprovalStep {
  id: string;
  stepOrder: number;
  role: Role;
  decision?: Decision | null;
  comment?: string | null;
  decidedByName?: string | null;
  decidedAt?: string | null;
}

export interface ApprovalTask {
  id: string;
  planId?: string;
  status: ApprovalStatus;
  currentStep: number;
  steps: ApprovalStep[];
  submittedByName?: string | null;
  createdAt?: string;
  decidedAt?: string | null;
}

/** 复查关联的前序/相关计划摘要 */
export interface RelatedPlan {
  id: string;
  version: number;
  title: string;
  status: PlanStatus;
  createdByName?: string | null;
  createdAt?: string;
  latestApprovalStatus?: ApprovalStatus | null;
}

export interface EnvironmentReading {
  id: string;
  artifactId?: string | null;
  artifactName?: string | null;
  location: string;
  temperature?: number | null;
  humidity?: number | null;
  lightLux?: number | null;
  note?: string | null;
  observedByName?: string | null;
  observedAt: string;
}

export interface PlanDetail {
  id: string;
  artifactId: string;
  artifactName: string;
  version: number;
  title: string;
  objective: string;
  status: PlanStatus;
  createdByName?: string | null;
  stages: PlanStage[];
  materials: PlanMaterial[];
  operationLogs: OperationLog[];
  approvalTask?: ApprovalTask | null;
  /** 本计划全部审批任务（含退回再提交的历史任务）及各自步骤意见 */
  approvalTasks?: ApprovalTask[];
  /** 同藏品前序/相关计划摘要（附最新审批结论） */
  relatedPlans?: RelatedPlan[];
  conditionReports?: ConditionReport[];
  environmentReadings?: EnvironmentReading[];
}

export interface ApprovalListItem {
  id: string;
  planId: string;
  planTitle: string;
  artifactName: string;
  submittedByName?: string | null;
  status: ApprovalStatus;
  currentStep: number;
  steps: ApprovalStep[];
  createdAt: string;
}

export interface ApprovalDetail extends ApprovalListItem {
  plan?: {
    id: string;
    title: string;
    objective: string;
    version: number;
    status: PlanStatus;
    stages?: PlanStage[];
    materials?: PlanMaterial[];
  } | null;
}

export interface MaterialBatch {
  id: string;
  name: string;
  materialType: string;
  batchNo: string;
  supplier?: string | null;
  producedAt?: string | null;
  expiresAt?: string | null;
  note?: string | null;
  registeredByName?: string | null;
  createdAt?: string;
}

export interface MaterialUsage {
  planId: string;
  planTitle: string;
  artifactName: string;
  stageName?: string | null;
  quantity: number;
  unit: string;
  createdAt: string;
}

export interface MaterialBatchDetail extends MaterialBatch {
  usages: MaterialUsage[];
}

export interface EvidenceExport {
  id: string;
  artifactId: string;
  artifactName?: string | null;
  planId?: string | null;
  planTitle?: string | null;
  requestedByName?: string | null;
  objectKey?: string;
  status?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  detail?: Record<string, unknown> | null;
  actorName?: string | null;
  actorRole?: string | null;
  createdAt: string;
}
