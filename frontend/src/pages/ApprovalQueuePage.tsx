import { useState, useEffect, useCallback, Fragment } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { approvalsApi } from '../api';
import type { Approval, ApprovalStage, ApprovalDecision } from '../types';

const stageLabels: Record<ApprovalStage, string> = {
  collection_manager: '藏品管理员初审',
  committee: '学术委员会审议',
  final: '最终审定',
};

const stageOptions: { value: string; label: string }[] = [
  { value: '', label: '全部阶段' },
  { value: 'collection_manager', label: '藏品管理员初审' },
  { value: 'committee', label: '学术委员会审议' },
  { value: 'final', label: '最终审定' },
];

const decisionOptions: { value: ApprovalDecision; label: string }[] = [
  { value: 'approved', label: '通过' },
  { value: 'rejected', label: '拒绝' },
  { value: 'returned_for_revision', label: '退回修改' },
];

export default function ApprovalQueuePage() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 10;

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [decisionForm, setDecisionForm] = useState({
    decision: 'approved' as ApprovalDecision,
    comments: '',
    conditions: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await approvalsApi.queue({
        stage: stage || undefined,
        page,
        limit,
      });
      setApprovals(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      setError(err.response?.data?.message || '加载审批队列失败');
    } finally {
      setLoading(false);
    }
  }, [stage, page]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleStageChange = (value: string) => {
    setStage(value);
    setPage(1);
  };

  const openApproval = (approval: Approval) => {
    setExpandedId(approval.id);
    setDecisionForm({ decision: 'approved', comments: '', conditions: '' });
    setError('');
  };

  const handleSubmitDecision = async (approvalId: string) => {
    setSubmitting(true);
    setError('');
    try {
      await approvalsApi.decide(approvalId, {
        decision: decisionForm.decision,
        comments: decisionForm.comments || undefined,
        conditions: decisionForm.decision === 'approved' ? decisionForm.conditions || undefined : undefined,
      });
      setExpandedId(null);
      await loadQueue();
    } catch (err: any) {
      setError(err.response?.data?.message || '提交审批决定失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">审批队列</h1>
        <p className="page-subtitle">待处理的修复计划审批请求，共 {total} 条</p>
      </div>

      <div className="card">
        <div className="search-bar">
          <select
            value={stage}
            onChange={(e) => handleStageChange(e.target.value)}
            style={{ maxWidth: 220 }}
          >
            {stageOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading"><div className="spinner" />加载中...</div>
        ) : approvals.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">✅</div>
            <div>暂无待审批事项</div>
          </div>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>计划标题</th>
                  <th>阶段</th>
                  <th>轮次</th>
                  <th>提交时间</th>
                  <th>发起人</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {approvals.map((approval) => (
                  <Fragment key={approval.id}>
                    <tr>
                      <td>
                        <Link to={`/plans/${approval.planId}`}>
                          {approval.plan?.title || approval.planId}
                        </Link>
                        {approval.plan?.collection && (
                          <div className="text-muted text-sm">
                            {approval.plan.collection.title}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-info">{stageLabels[approval.stage]}</span>
                      </td>
                      <td>第{approval.round}轮</td>
                      <td>{dayjs(approval.requestedAt).format('YYYY-MM-DD HH:mm')}</td>
                      <td>{approval.plan?.author?.displayName || '-'}</td>
                      <td>
                        <button
                          className="btn-primary btn-sm"
                          onClick={() => openApproval(approval)}
                        >
                          审批
                        </button>
                      </td>
                    </tr>
                    {expandedId === approval.id && (
                      <tr>
                        <td colSpan={6} style={{ background: '#f7fafc' }}>
                          <div style={{ padding: '12px 0' }}>
                            <div className="font-bold mb-8">计划详情摘要</div>
                            {approval.plan && (
                              <div className="text-sm mb-16">
                                <div><strong>标题：</strong>{approval.plan.title}</div>
                                {approval.plan.summary && (
                                  <div className="mt-8"><strong>摘要：</strong>{approval.plan.summary}</div>
                                )}
                                {approval.plan.objective && (
                                  <div className="mt-8"><strong>修复目标：</strong>{approval.plan.objective}</div>
                                )}
                                {approval.plan.riskAssessment && (
                                  <div className="mt-8"><strong>风险评估：</strong>{approval.plan.riskAssessment}</div>
                                )}
                                {approval.plan.expectedOutcome && (
                                  <div className="mt-8"><strong>预期成果：</strong>{approval.plan.expectedOutcome}</div>
                                )}
                                <div className="mt-8">
                                  <strong>版本：</strong>v{approval.plan.version}
                                  {' · '}
                                  <strong>预计完成：</strong>
                                  {approval.plan.expectedEndDate
                                    ? dayjs(approval.plan.expectedEndDate).format('YYYY-MM-DD')
                                    : '-'}
                                </div>
                                {approval.plan.steps && approval.plan.steps.length > 0 && (
                                  <div className="mt-8">
                                    <strong>修复步骤（{approval.plan.steps.length}）：</strong>
                                    <ol style={{ marginLeft: 20, marginTop: 4 }}>
                                      {[...approval.plan.steps]
                                        .sort((a, b) => a.orderIndex - b.orderIndex)
                                        .map((s) => (
                                          <li key={s.id}>
                                            {s.title}
                                            <span className="text-muted"> - {s.technique || '未指定技术'}</span>
                                          </li>
                                        ))}
                                    </ol>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="form-row">
                              <div className="form-group">
                                <label>审批决定</label>
                                <select
                                  value={decisionForm.decision}
                                  onChange={(e) => setDecisionForm({
                                    ...decisionForm,
                                    decision: e.target.value as ApprovalDecision,
                                  })}
                                >
                                  {decisionOptions.map((o) => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <div className="form-group">
                              <label>审批意见</label>
                              <textarea
                                value={decisionForm.comments}
                                onChange={(e) => setDecisionForm({ ...decisionForm, comments: e.target.value })}
                                placeholder="请输入审批意见..."
                              />
                            </div>
                            {decisionForm.decision === 'approved' && (
                              <div className="form-group">
                                <label>附加条件</label>
                                <textarea
                                  value={decisionForm.conditions}
                                  onChange={(e) => setDecisionForm({ ...decisionForm, conditions: e.target.value })}
                                  placeholder="通过时可附加条件..."
                                />
                              </div>
                            )}
                            {error && <div className="text-danger text-sm mb-16">{error}</div>}
                            <div className="flex gap-8" style={{ justifyContent: 'flex-end' }}>
                              <button className="btn-secondary" onClick={() => setExpandedId(null)}>
                                取消
                              </button>
                              <button
                                className="btn-primary"
                                onClick={() => handleSubmitDecision(approval.id)}
                                disabled={submitting}
                              >
                                {submitting ? '提交中...' : '提交审批决定'}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  上一页
                </button>
                <span className="pagination-info">
                  第 {page} / {totalPages} 页
                </span>
                <button
                  className="btn-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  下一页
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
