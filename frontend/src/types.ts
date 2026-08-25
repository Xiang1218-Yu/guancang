export type UserRole = 'restorer' | 'manager' | 'committee' | 'admin';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  roleLabel?: string;
  email?: string;
}

export interface Collection {
  id: string;
  accessionNumber: string;
  name: string;
  category?: string;
  era?: string;
  material?: string;
  dimensions?: string;
  location?: string;
  description?: string;
  status: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionImage {
  id: string;
  collectionId: string;
  objectKey: string;
  fileName: string;
  contentType?: string;
  size: number;
  kind: string;
  caption?: string;
  phaseId?: string;
  uploadedBy?: string;
  createdAt: string;
  url?: string;
}

export interface Condition {
  type: string;
  severity: 'low' | 'medium' | 'high';
  location: string;
  note?: string;
}

export interface Assessment {
  id: string;
  collectionId: string;
  title: string;
  summary?: string;
  conditions: Condition[];
  riskLevel: 'low' | 'medium' | 'high';
  imageIds: string[];
  assessedBy?: string;
  createdAt: string;
}

export interface PlanPhase {
  id?: string;
  planId?: string;
  sequence: number;
  name: string;
  description?: string;
  method?: string;
  plannedMaterials?: string;
  estimatedDays?: number;
  status?: string;
}

export interface ApprovalStep {
  id: string;
  sequence: number;
  approverRole: UserRole;
  decision: string;
  decidedBy?: string;
  comment?: string;
  decidedAt?: string;
}

export interface ApprovalRequest {
  id: string;
  planId: string;
  planVersion: number;
  status: string;
  currentStep: number;
  submittedBy?: string;
  note?: string;
  steps: ApprovalStep[];
  plan?: RestorationPlan;
  createdAt: string;
}

export interface RestorationPlan {
  id: string;
  collectionId: string;
  title: string;
  objective?: string;
  rationale?: string;
  assessmentId?: string;
  status: string;
  version: number;
  createdBy?: string;
  phases: PlanPhase[];
  approvals?: ApprovalRequest[];
  collection?: Collection;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialBatch {
  id: string;
  batchNumber: string;
  name: string;
  category?: string;
  supplier?: string;
  specification?: string;
  productionDate?: string;
  expiryDate?: string;
  quantity: number;
  unit?: string;
  note?: string;
  registeredBy?: string;
  createdAt: string;
}

export interface OperationLog {
  id: string;
  collectionId: string;
  planId?: string;
  phaseId?: string;
  materialBatchIds: string[];
  materialUsage: Array<{ batchId: string; quantity: number; unit: string }>;
  action: string;
  detail?: string;
  performedAt: string;
  performedBy?: string;
  imageIds: string[];
  createdAt: string;
  materials?: MaterialBatch[];
}

export interface EnvironmentObservation {
  id: string;
  collectionId: string;
  location?: string;
  temperature?: number;
  humidity?: number;
  illuminance?: number;
  uv?: number;
  outOfRange: boolean;
  note?: string;
  observedAt: string;
  observedBy?: string;
  createdAt: string;
}

export interface EvidenceChain {
  collection: Collection;
  images: InspectionImage[];
  assessments: Assessment[];
  plans: RestorationPlan[];
  operationLogs: OperationLog[];
  environmentObservations: EnvironmentObservation[];
  summary: {
    imageCount: number;
    assessmentCount: number;
    planCount: number;
    approvedPlans: number;
    operationCount: number;
    materialsUsed: number;
    observationCount: number;
    outOfRangeObservations: number;
    newDamageDetected: boolean;
    newDamageImageCount: number;
  };
  generatedAt: string;
}

export interface DashboardOverview {
  totals: {
    collections: number;
    plans: number;
    pendingApprovals: number;
    materials: number;
    observations: number;
    outOfRangeObservations: number;
  };
  collectionStatus: Record<string, number>;
  planStatus: Record<string, number>;
  pendingApprovals: Array<{
    id: string;
    planId: string;
    planTitle?: string;
    collectionName?: string;
    currentStep: number;
    currentRole?: string;
    submittedBy?: string;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entityType?: string;
    entityId?: string;
    actorName?: string;
    actorRole?: string;
    metadata: Record<string, any>;
    createdAt: string;
  }>;
}
