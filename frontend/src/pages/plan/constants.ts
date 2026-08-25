import type { PlanStatus, StepStatus, ApprovalStage, ApprovalDecision } from '../../types';

export const planStatusLabels: Record<PlanStatus, string> = {
  draft: '草稿', submitted: '审批中', approved: '已批准', rejected: '已拒绝',
  revision_required: '需修改', in_progress: '执行中', completed: '已完成', cancelled: '已取消',
};

export const stepStatusLabels: Record<StepStatus, string> = {
  pending: '待开始', in_progress: '进行中', completed: '已完成', skipped: '已跳过',
};

export const stageLabels: Record<ApprovalStage, string> = {
  collection_manager: '藏品管理员初审', committee: '学术委员会审议', final: '最终审定',
};

export const decisionLabels: Record<ApprovalDecision, string> = {
  pending: '待审批', approved: '通过', rejected: '拒绝', returned_for_revision: '退回修改',
};

export const decisionBadgeClass: Record<ApprovalDecision, string> = {
  pending: 'badge badge-info', approved: 'badge badge-success',
  rejected: 'badge badge-danger', returned_for_revision: 'badge badge-warning',
};

export const actionLabels: Record<string, string> = {
  approval_requested: '发起审批', approval_granted: '审批通过', approval_rejected: '审批拒绝',
  approval_returned: '退回修改', plan_resubmitted: '重新提交',
  plan_version_created: '版本创建', status_changed: '状态变更',
};
