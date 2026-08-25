import type { ConditionLevel, Decision, ImageKind, PlanStatus, Role } from './api/types';

export const ROLE_LABELS: Record<Role, string> = {
  RESTORER: '修复师',
  REGISTRAR: '藏品管理员',
  COMMITTEE: '学术委员会',
};

export const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  DRAFT: '草稿',
  IN_APPROVAL: '审批中',
  APPROVED: '已批准',
  REJECTED: '已驳回',
  RETURNED: '已退回',
  IN_PROGRESS: '修复中',
  COMPLETED: '已完成',
};

export const PLAN_STATUS_COLORS: Record<PlanStatus, string> = {
  DRAFT: 'gray',
  IN_APPROVAL: 'blue',
  APPROVED: 'green',
  REJECTED: 'red',
  RETURNED: 'orange',
  IN_PROGRESS: 'purple',
  COMPLETED: 'teal',
};

export const CONDITION_LEVEL_LABELS: Record<ConditionLevel, string> = {
  GOOD: '良好',
  FAIR: '一般',
  POOR: '较差',
  CRITICAL: '濒危',
};

export const CONDITION_LEVEL_COLORS: Record<ConditionLevel, string> = {
  GOOD: 'green',
  FAIR: 'blue',
  POOR: 'orange',
  CRITICAL: 'red',
};

export const IMAGE_KIND_LABELS: Record<string, string> = {
  INSPECTION: '检查',
  BEFORE: '修复前',
  DURING: '修复中',
  AFTER: '修复后',
  DAMAGE: '新损伤',
};

export const IMAGE_KIND_OPTIONS: ImageKind[] = ['INSPECTION', 'BEFORE', 'DURING', 'AFTER', 'DAMAGE'];

export const IMAGE_KIND_COLORS: Record<string, string> = {
  INSPECTION: 'blue',
  BEFORE: 'gray',
  DURING: 'purple',
  AFTER: 'green',
  DAMAGE: 'red',
};

export const ARTIFACT_STATUS_LABELS: Record<string, string> = {
  IN_STORAGE: '在库',
  UNDER_ASSESSMENT: '评估中',
  IN_RESTORATION: '修复中',
  RESTORED: '已修复',
};

export const ARTIFACT_STATUS_COLORS: Record<string, string> = {
  IN_STORAGE: 'gray',
  UNDER_ASSESSMENT: 'blue',
  IN_RESTORATION: 'purple',
  RESTORED: 'green',
};

export const APPROVAL_STATUS_LABELS: Record<string, string> = {
  PENDING: '待审批',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  RETURNED: '已退回',
};

export const APPROVAL_STATUS_COLORS: Record<string, string> = {
  PENDING: 'blue',
  APPROVED: 'green',
  REJECTED: 'red',
  RETURNED: 'orange',
};

export const DECISION_LABELS: Record<Decision, string> = {
  APPROVE: '通过',
  RETURN: '退回修改',
  REJECT: '驳回',
};

export const DECISION_COLORS: Record<Decision, string> = {
  APPROVE: 'green',
  RETURN: 'orange',
  REJECT: 'red',
};

export const STEP_ROLE_LABELS: Record<number, string> = {
  1: '藏品管理员初审',
  2: '学术委员会终审',
};
