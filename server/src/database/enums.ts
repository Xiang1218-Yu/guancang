export enum UserRole {
  RESTORER = 'RESTORER',       // 修复师
  MANAGER = 'MANAGER',         // 藏品管理员
  COMMITTEE = 'COMMITTEE',     // 学术委员会
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.RESTORER]: '修复师',
  [UserRole.MANAGER]: '藏品管理员',
  [UserRole.COMMITTEE]: '学术委员会',
};

// 修复计划状态：草稿 / 审批中 / 已批准 / 已退回
export enum PlanStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  [PlanStatus.DRAFT]: '草稿',
  [PlanStatus.SUBMITTED]: '审批中',
  [PlanStatus.APPROVED]: '已批准',
  [PlanStatus.REJECTED]: '已退回',
};

// 一轮审批的状态
export enum ApprovalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum StepStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.PENDING]: '审批中',
  [ApprovalStatus.APPROVED]: '已通过',
  [ApprovalStatus.REJECTED]: '已退回',
};

// 状况评估等级：A 完好 / B 良好 / C 一般 / D 堪忧
export enum ConditionGrade {
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
}

export const GRADE_LABELS: Record<ConditionGrade, string> = {
  [ConditionGrade.A]: 'A（完好）',
  [ConditionGrade.B]: 'B（良好）',
  [ConditionGrade.C]: 'C（一般）',
  [ConditionGrade.D]: 'D（堪忧）',
};

export enum ExportStatus {
  PENDING = 'PENDING',
  DONE = 'DONE',
  FAILED = 'FAILED',
}
