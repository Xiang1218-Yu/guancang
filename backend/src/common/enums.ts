export enum UserRole {
  /** 修复师 */
  RESTORER = 'restorer',
  /** 藏品管理员 */
  MANAGER = 'manager',
  /** 学术委员会 */
  COMMITTEE = 'committee',
  /** 系统管理员 */
  ADMIN = 'admin',
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.RESTORER]: '修复师',
  [UserRole.MANAGER]: '藏品管理员',
  [UserRole.COMMITTEE]: '学术委员会',
  [UserRole.ADMIN]: '系统管理员',
};

/** 藏品状态 */
export enum CollectionStatus {
  ARCHIVED = 'archived', // 已建档
  ASSESSING = 'assessing', // 状况评估中
  PLANNING = 'planning', // 计划编制中
  UNDER_REVIEW = 'under_review', // 审批中
  RESTORING = 'restoring', // 修复中
  COMPLETED = 'completed', // 已完成
}

/** 检查影像类型 */
export enum ImageKind {
  BEFORE = 'before', // 修复前
  DURING = 'during', // 修复中
  AFTER = 'after', // 修复后
  DETAIL = 'detail', // 局部细节
  DAMAGE = 'damage', // 新损伤
}

/** 修复计划状态 */
export enum PlanStatus {
  DRAFT = 'draft', // 草稿
  SUBMITTED = 'submitted', // 已提交待审批
  RETURNED = 'returned', // 被退回
  APPROVED = 'approved', // 审批通过
  REJECTED = 'rejected', // 审批否决
  EXECUTING = 'executing', // 执行中
  DONE = 'done', // 执行完成
}

/** 修复阶段状态 */
export enum PhaseStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

/** 审批流程整体状态 */
export enum ApprovalStatus {
  PENDING = 'pending', // 进行中
  APPROVED = 'approved', // 全部通过
  REJECTED = 'rejected', // 被否决
  RETURNED = 'returned', // 退回申请人
}

/** 单步审批决定 */
export enum ApprovalDecision {
  PENDING = 'pending',
  APPROVE = 'approve',
  REJECT = 'reject',
  RETURN = 'return', // 退回再提交
}

/** 审计事件类型 */
export enum AuditAction {
  COLLECTION_CREATE = 'collection.create',
  COLLECTION_UPDATE = 'collection.update',
  IMAGE_UPLOAD = 'image.upload',
  ASSESSMENT_CREATE = 'assessment.create',
  PLAN_CREATE = 'plan.create',
  PLAN_UPDATE = 'plan.update',
  PLAN_SUBMIT = 'plan.submit',
  PLAN_RESUBMIT = 'plan.resubmit',
  APPROVAL_DECISION = 'approval.decision',
  MATERIAL_REGISTER = 'material.register',
  OPERATION_LOG = 'operation.log',
  ENV_OBSERVATION = 'env.observation',
  EVIDENCE_EXPORT = 'evidence.export',
}
