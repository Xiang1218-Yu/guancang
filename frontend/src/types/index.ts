export type UserRole = 'restorer' | 'collection_manager' | 'committee_member' | 'admin';

export interface User {
  id: string;
  username: string;
  displayName: string;
  roles: UserRole[];
  department?: string;
  email?: string;
}

export type CollectionStatus = 'active' | 'under_restoration' | 'completed' | 'archived';

export interface Collection {
  id: string;
  accessionNumber: string;
  title: string;
  description?: string;
  dynasty?: string;
  category?: string;
  material?: string;
  dimensions?: string;
  status: CollectionStatus;
  location?: string;
  acquisitionDate?: string;
  managerId?: string;
  manager?: User;
  images?: CollectionImage[];
  assessments?: ConditionAssessment[];
  plans?: RestorationPlan[];
  environmentObservations?: EnvironmentObservation[];
  createdAt: string;
  updatedAt: string;
}

export type ImageType =
  | 'overview' | 'damage' | 'detail' | 'xray' | 'uv'
  | 'infrared' | 'during_restoration' | 'after_restoration' | 'other';

export interface CollectionImage {
  id: string;
  filename: string;
  originalName: string;
  mimeType?: string;
  size: number;
  imageType: ImageType;
  caption?: string;
  storageKey?: string;
  url?: string;
  collectionId: string;
  createdAt: string;
}

export type DamageSeverity = 'none' | 'minor' | 'moderate' | 'severe' | 'critical';

export interface ConditionAssessment {
  id: string;
  summary: string;
  damageDescription?: string;
  overallSeverity: DamageSeverity;
  structuralCondition?: string;
  surfaceCondition?: string;
  previousRestorations?: string;
  recommendations?: string;
  damageAreas?: Record<string, unknown>;
  collectionId: string;
  assessorId: string;
  assessor?: User;
  assessmentDate: string;
  createdAt: string;
}

export type PlanStatus =
  | 'draft' | 'submitted' | 'approved' | 'rejected'
  | 'revision_required' | 'in_progress' | 'completed' | 'cancelled';

export interface RestorationPlan {
  id: string;
  title: string;
  summary?: string;
  objective?: string;
  status: PlanStatus;
  version: number;
  riskAssessment?: string;
  expectedOutcome?: string;
  startDate?: string;
  expectedEndDate?: string;
  completedDate?: string;
  collectionId: string;
  collection?: Collection;
  authorId?: string;
  author?: User;
  previousVersionId?: string;
  previousVersion?: RestorationPlan;
  steps?: RestorationStep[];
  approvals?: Approval[];
  operationLogs?: OperationLog[];
  materialUsages?: MaterialUsage[];
  createdAt: string;
  updatedAt: string;
}

export type StepStatus = 'pending' | 'in_progress' | 'completed' | 'skipped';

export interface RestorationStep {
  id: string;
  orderIndex: number;
  title: string;
  description?: string;
  technique?: string;
  tools?: string;
  status: StepStatus;
  phase: number;
  startedAt?: string;
  completedAt?: string;
  notes?: string;
  planId: string;
  createdAt: string;
  updatedAt: string;
}

export type ApprovalDecision = 'pending' | 'approved' | 'rejected' | 'returned_for_revision';
export type ApprovalStage = 'collection_manager' | 'committee' | 'final';

export interface Approval {
  id: string;
  stage: ApprovalStage;
  decision: ApprovalDecision;
  comments?: string;
  conditions?: string;
  planId: string;
  plan?: RestorationPlan;
  reviewerId?: string;
  reviewer?: User;
  round: number;
  auditLogs?: AuditLog[];
  requestedAt: string;
  decidedAt?: string;
}

export type AuditAction =
  | 'approval_requested' | 'approval_granted' | 'approval_rejected'
  | 'approval_returned' | 'plan_resubmitted' | 'plan_version_created' | 'status_changed';

export interface AuditLog {
  id: string;
  action: AuditAction;
  description: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  approvalId?: string;
  planId?: string;
  actorId?: string;
  actor?: User;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
}

export interface Material {
  id: string;
  name: string;
  category?: string;
  manufacturer?: string;
  supplier?: string;
  batchNumber?: string;
  lotNumber?: string;
  productionDate?: string;
  expiryDate?: string;
  safetyDataSheetUrl?: string;
  composition?: string;
  notes?: string;
  currentStock: number;
  unit?: string;
  storageLocation?: string;
  usages?: MaterialUsage[];
  createdAt: string;
  updatedAt: string;
}

export interface MaterialUsage {
  id: string;
  quantity: number;
  unit?: string;
  purpose?: string;
  materialId: string;
  material?: Material;
  planId: string;
  plan?: RestorationPlan;
  stepId?: string;
  step?: RestorationStep;
  usedAt: string;
}

export type OperationType =
  | 'step_started' | 'step_completed' | 'material_applied'
  | 'observation_recorded' | 'damage_noted' | 'plan_submitted'
  | 'plan_approved' | 'plan_rejected' | 'plan_returned'
  | 'plan_resubmitted' | 'plan_completed' | 'other';

export interface OperationLog {
  id: string;
  operationType: OperationType;
  description: string;
  details?: Record<string, unknown>;
  imageUrl?: string;
  operatorId: string;
  operator?: User;
  planId?: string;
  plan?: RestorationPlan;
  stepId?: string;
  step?: RestorationStep;
  collectionId?: string;
  operatedAt: string;
}

export interface EnvironmentObservation {
  id: string;
  temperature?: number;
  humidity?: number;
  luxLevel?: number;
  uvLevel?: number;
  airQuality?: number;
  notes?: string;
  readings?: Record<string, unknown>;
  observationLocation?: string;
  collectionId: string;
  collection?: Collection;
  observerId: string;
  observer?: User;
  observedAt: string;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DashboardStats {
  collections: { total: number; active: number; underRestoration: number; completed: number };
  plans: { total: number; draft: number; submitted: number; approved: number; inProgress: number; completed: number; rejected: number; revisionRequired: number };
  approvals: { pending: number; approvedThisMonth: number; rejectedThisMonth: number };
  materials: { total: number; lowStock: number };
  recentActivities: OperationLog[];
  pendingApprovalsCount: number;
  environmentAlerts: number;
}
