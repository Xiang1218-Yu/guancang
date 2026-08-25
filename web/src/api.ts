// API 客户端：统一加 x-user-id 身份头，对接 NestJS 后端 /api
const USER_KEY = 'guancang-user-id';
// 默认走 Vite 代理（/api）；可用 VITE_API_BASE_URL 指定后端绝对地址（如 http://127.0.0.1:3100/api）
const API_BASE: string =
  (import.meta as any).env?.VITE_API_BASE_URL || '/api';

export function getUserId(): string {
  return localStorage.getItem(USER_KEY) || '';
}

// 本地存储驱动返回 /api/storage/... 相对地址；直连后端场景下拼接后端基址
export function assetUrl(u?: string | null): string {
  if (!u) return '';
  if (u.startsWith('/api/')) return API_BASE + u.slice(4);
  return u;
}
export function setUserId(id: string) {
  localStorage.setItem(USER_KEY, id);
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'x-user-id': getUserId(),
    ...(options.headers as Record<string, string>),
  };
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let message = `请求失败（${res.status}）`;
    try {
      const err = await res.json();
      message = err.message || message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function apiUpload<T = any>(path: string, formData: FormData): Promise<T> {
  return api<T>(path, { method: 'POST', body: formData });
}

// ---------- 类型 ----------
export type Role = 'RESTORER' | 'MANAGER' | 'COMMITTEE';

export interface User {
  id: string;
  name: string;
  role: Role;
  title?: string;
}

export interface Collection {
  id: string;
  accessionNo: string;
  name: string;
  category: string;
  period?: string;
  description?: string;
  dimensions?: string;
  location?: string;
  conditionSummary?: string;
}

export interface InspectionImage {
  id: string;
  filename: string;
  kind: string;
  caption?: string;
  url: string;
  size: number;
  uploadedBy?: User;
  createdAt: string;
}

export interface ConditionReport {
  id: string;
  collectionId?: string;
  assessedDate: string;
  grade: string;
  conditionDetail: string;
  recommendation?: string;
  imageIds: string[];
  assessor?: User;
  createdAt: string;
}

export interface PlanPhase {
  id?: string;
  sequence: number;
  name: string;
  objective?: string;
  steps?: string;
  plannedMaterials?: string;
  plannedStartDate?: string;
  plannedEndDate?: string;
}

// 不可变计划版本快照（每次提交审批固化）
export interface PlanVersion {
  id: string;
  planId: string;
  version: number;
  title: string;
  summary?: string;
  phasesSnapshot: PlanPhase[];
  approvalId?: string;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  submittedBy?: User;
  submittedAt: string;
  createdAt?: string;
}

export interface ApprovalStep {
  id: string;
  sequence: number;
  role: Role;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decidedBy?: User;
  comment?: string;
  decidedAt?: string;
}

export interface Approval {
  id: string;
  planId?: string;
  round: number;
  planVersionId?: string;
  planVersion?: PlanVersion;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  initiatedBy?: User;
  submitNote?: string;
  createdAt: string;
  completedAt?: string;
  steps?: ApprovalStep[];
  plan?: RestorationPlan;
}

export interface RestorationPlan {
  id: string;
  collectionId: string;
  updatedAt?: string;
  title: string;
  summary?: string;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  version: number;
  createdBy?: User;
  createdAt: string;
  submittedAt?: string;
  decidedAt?: string;
  phases?: PlanPhase[];
  approvals?: Approval[];
  collection?: Collection;
  phaseCount?: number;
}

export interface QueueItem {
  step: ApprovalStep;
  approval: Approval;
  plan: RestorationPlan;
  collection: Collection;
}

export interface MaterialBatch {
  id: string;
  name: string;
  batchNo: string;
  manufacturer?: string;
  specification?: string;
  quantity: number;
  unit: string;
  receivedDate?: string;
  usedDate?: string;
  safetyNote?: string;
  notes?: string;
  collection?: Collection;
  registeredBy?: User;
  usages?: { id: string; title: string; operatedAt: string; operatorName?: string; phaseName?: string }[];
}

export interface OperationLog {
  id: string;
  planId?: string;
  title: string;
  description: string;
  phase?: PlanPhase;
  plan?: RestorationPlan;
  operator?: User;
  operatedAt: string;
  materialBatchIds: string[];
  materials?: { id: string; name: string; batchNo: string }[];
}

export interface EnvironmentObservation {
  id: string;
  observedAt: string;
  temperature: number;
  humidity: number;
  lightLevel?: number;
  notes?: string;
  observer?: User;
  collection?: Collection;
}

export interface ReviewRecord {
  id: string;
  planId?: string;
  planVersionId?: string;
  planVersion?: PlanVersion;
  reviewDate: string;
  newDamageFound: boolean;
  damageDescription?: string;
  conclusion: string;
  plan?: RestorationPlan;
  reviewer?: User;
  linkedEnvironmentIds: string[];
  linkedApprovalIds: string[];
  linkedEnvironments?: EnvironmentObservation[];
  linkedApprovals?: Approval[];
}

export interface EvidenceExport {
  id: string;
  status: 'PENDING' | 'DONE' | 'FAILED';
  jsonKey?: string;
  markdownKey?: string;
  fileSize: number;
  errorMessage?: string;
  collection?: Collection;
  requestedBy?: User;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  summary?: string;
  actor?: User;
  actorRole: Role;
  createdAt: string;
}

export interface OverviewStats {
  totalCollections: number;
  totalPlans: number;
  plansByStatus: Record<string, number>;
  myPendingCount: number;
  totalMaterials: number;
  totalObservations: number;
  totalExports: number;
  newDamageReviews: number;
  recentAudits: AuditLog[];
  recentPlans: {
    id: string; title: string; status: string; version: number;
    collectionName?: string; collectionId: string; createdByName?: string; updatedAt: string;
  }[];
}

export const ROLE_LABEL: Record<Role, string> = {
  RESTORER: '修复师',
  MANAGER: '藏品管理员',
  COMMITTEE: '学术委员会',
};

export const PLAN_STATUS_LABEL: Record<string, string> = {
  DRAFT: '草稿',
  SUBMITTED: '审批中',
  APPROVED: '已批准',
  REJECTED: '已退回',
};

export const APPROVAL_STATUS_LABEL: Record<string, string> = {
  PENDING: '审批中',
  APPROVED: '已通过',
  REJECTED: '已退回',
};

export const STEP_STATUS_LABEL: Record<string, string> = {
  PENDING: '待处理',
  APPROVED: '通过',
  REJECTED: '退回',
};

export const GRADE_LABEL: Record<string, string> = {
  A: 'A（完好）',
  B: 'B（良好）',
  C: 'C（一般）',
  D: 'D（堪忧）',
};

export function fmtDate(s?: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString('zh-CN');
}

export function fmtDateTime(s?: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
