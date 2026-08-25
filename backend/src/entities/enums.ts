/** 系统内使用的各类枚举定义 */

/** 用户角色 */
export enum UserRole {
  RESTORER = 'RESTORER', // 修复师
  REGISTRAR = 'REGISTRAR', // 藏品管理员
  COMMITTEE = 'COMMITTEE', // 学术委员会
}

/** 藏品状态 */
export enum ArtifactStatus {
  IN_STORAGE = 'IN_STORAGE', // 在库
  UNDER_ASSESSMENT = 'UNDER_ASSESSMENT', // 评估中
  IN_RESTORATION = 'IN_RESTORATION', // 修复中
  RESTORED = 'RESTORED', // 已修复
}

/** 检查影像类型 */
export enum ImageKind {
  INSPECTION = 'INSPECTION',
  BEFORE = 'BEFORE',
  DURING = 'DURING',
  AFTER = 'AFTER',
  DAMAGE = 'DAMAGE',
}

/** 状况等级 */
export enum ConditionLevel {
  GOOD = 'GOOD',
  FAIR = 'FAIR',
  POOR = 'POOR',
  CRITICAL = 'CRITICAL',
}

/** 修复计划状态 */
export enum PlanStatus {
  DRAFT = 'DRAFT',
  IN_APPROVAL = 'IN_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  RETURNED = 'RETURNED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}

/** 审批任务状态 */
export enum ApprovalTaskStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  RETURNED = 'RETURNED',
}

/** 审批决策 */
export enum ApprovalDecision {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
  RETURN = 'RETURN',
}

/** 证据导出状态（当前仅 DONE） */
export enum ExportStatus {
  DONE = 'DONE',
}
