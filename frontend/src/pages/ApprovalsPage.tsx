import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { decideApproval, fetchApproval, fetchApprovals } from '../api/approvals';
import {
  APPROVAL_STATUS_COLORS,
  APPROVAL_STATUS_LABELS,
  DECISION_COLORS,
  DECISION_LABELS,
  STEP_ROLE_LABELS,
} from '../constants';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { fmtTime } from '../utils';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import type { ApprovalDetail, ApprovalListItem, Decision } from '../api/types';

type TabKey = 'mine' | 'all';

export default function ApprovalsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TabKey>('mine');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [decideState, setDecideState] = useState<{ id: string; decision: Decision } | null>(null);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');

  const listQuery = useQuery({
    queryKey: ['approvals', tab],
    queryFn: () =>
      tab === 'mine' ? fetchApprovals({ status: 'PENDING', mine: true }) : fetchApprovals({}),
  });

  const detailQuery = useQuery({
    queryKey: ['approval', detailId],
    queryFn: () => fetchApproval(detailId!),
    enabled: !!detailId,
  });

  const decideMutation = useMutation({
    mutationFn: () => decideApproval(decideState!.id, { decision: decideState!.decision, comment: comment.trim() }),
    onSuccess: () => {
      toast('审批意见已提交', 'success');
      setDecideState(null);
      setComment('');
      setDetailId(null);
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
    onError: (e) => setCommentError(e instanceof Error ? e.message : '提交失败'),
  });

  const openDecide = (id: string, decision: Decision) => {
    setDecideState({ id, decision });
    setComment('');
    setCommentError('');
  };

  const handleDecide = (e: FormEvent) => {
    e.preventDefault();
    if (!decideState) return;
    if ((decideState.decision === 'RETURN' || decideState.decision === 'REJECT') && !comment.trim()) {
      setCommentError('退回 / 驳回时必须填写审批意见');
      return;
    }
    setCommentError('');
    decideMutation.mutate();
  };

  const canDecide = (item: ApprovalListItem) => {
    if (item.status !== 'PENDING') return false;
    if (item.currentStep === 1) return hasRole('REGISTRAR');
    if (item.currentStep === 2) return hasRole('COMMITTEE');
    return false;
  };

  const items = listQuery.data ?? [];

  return (
    <div>
      <h1 className="page-title">审批队列</h1>
      <p className="page-desc">修复计划两级审批 · 藏品管理员初审 → 学术委员会终审</p>

      <div className="tabs">
        <button className={`tab ${tab === 'mine' ? 'active' : ''}`} onClick={() => setTab('mine')}>
          我的待办
        </button>
        <button className={`tab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>
          全部 / 已办
        </button>
      </div>

      {listQuery.isLoading ? (
        <div className="loading">加载中…</div>
      ) : listQuery.isError ? (
        <div className="form-error">{listQuery.error instanceof Error ? listQuery.error.message : '加载失败'}</div>
      ) : items.length === 0 ? (
        <EmptyState text={tab === 'mine' ? '暂无待办审批' : '暂无审批记录'} />
      ) : (
        items.map((item) => (
          <div key={item.id} className="approval-card" onClick={() => setDetailId(item.id)}>
            <div className="approval-card-head">
              <span className="approval-card-title">{item.planTitle}</span>
              <StatusBadge
                label={APPROVAL_STATUS_LABELS[item.status] ?? item.status}
                color={APPROVAL_STATUS_COLORS[item.status] ?? 'gray'}
              />
              {item.status === 'PENDING' && (
                <StatusBadge
                  label={`当前：${STEP_ROLE_LABELS[item.currentStep] ?? `第 ${item.currentStep} 步`}`}
                  color="purple"
                />
              )}
            </div>
            <div className="approval-card-meta">
              <span>藏品：{item.artifactName}</span>
              <span>提交人：{item.submittedByName || '—'}</span>
              <span>提交时间：{fmtTime(item.createdAt)}</span>
            </div>
          </div>
        ))
      )}

      <Modal open={!!detailId} title="审批详情" onClose={() => setDetailId(null)} width={680}>
        {detailQuery.isLoading ? (
          <div className="loading">加载中…</div>
        ) : detailQuery.isError || !detailQuery.data ? (
          <div className="form-error">
            {detailQuery.error instanceof Error ? detailQuery.error.message : '加载失败'}
          </div>
        ) : (
          <ApprovalDetailView
            detail={detailQuery.data}
            canDecide={canDecide(detailQuery.data)}
            onDecide={openDecide}
          />
        )}
      </Modal>

      <Modal
        open={!!decideState}
        title={decideState ? `审批操作：${DECISION_LABELS[decideState.decision]}` : ''}
        onClose={() => setDecideState(null)}
      >
        <form onSubmit={handleDecide}>
          {commentError && <div className="form-error">{commentError}</div>}
          <div className="form-item">
            <label>
              审批意见
              {decideState && decideState.decision !== 'APPROVE' && <span style={{ color: 'var(--red)' }}> *</span>}
            </label>
            <textarea
              className="textarea"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                decideState?.decision === 'APPROVE' ? '选填' : '请说明退回 / 驳回原因（必填）'
              }
            />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setDecideState(null)}>
              取消
            </button>
            <button
              type="submit"
              className={`btn ${
                decideState?.decision === 'APPROVE'
                  ? 'btn-success'
                  : decideState?.decision === 'RETURN'
                    ? 'btn-warning'
                    : 'btn-danger'
              }`}
              disabled={decideMutation.isPending}
            >
              {decideMutation.isPending ? '提交中…' : '确认提交'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ApprovalDetailView({
  detail,
  canDecide,
  onDecide,
}: {
  detail: ApprovalDetail;
  canDecide: boolean;
  onDecide: (id: string, decision: Decision) => void;
}) {
  const plan = detail.plan;
  const steps = [...(detail.steps ?? [])].sort((a, b) => a.stepOrder - b.stepOrder);

  return (
    <div>
      <div className="kv">
        <span className="k">计划标题</span>
        {detail.planTitle}
      </div>
      <div className="kv">
        <span className="k">所属藏品</span>
        {detail.artifactName}
      </div>
      <div className="kv">
        <span className="k">提交人</span>
        {detail.submittedByName || '—'} · {fmtTime(detail.createdAt)}
      </div>
      {plan && (
        <>
          <div className="kv">
            <span className="k">修复目标</span>
            {plan.objective}
          </div>
          <div className="kv">
            <span className="k">阶段数</span>
            {plan.stages?.length ?? 0} 个阶段
          </div>
          {plan.materials && plan.materials.length > 0 && (
            <div className="mt-16">
              <div className="form-label" style={{ marginBottom: 8 }}>
                材料清单
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th>材料</th>
                    <th>批次号</th>
                    <th>用量</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.materials.map((m) => (
                    <tr key={m.id}>
                      <td>{m.materialName}</td>
                      <td>{m.batchNo}</td>
                      <td>
                        {m.quantity} {m.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <div className="mt-16">
        <div className="form-label" style={{ marginBottom: 8 }}>
          审批步骤
        </div>
        <div className="timeline">
          {steps.map((step) => (
            <div
              key={step.id}
              className={`timeline-item ${
                step.decision ? (step.decision === 'APPROVE' ? 'done' : 'bad') : 'pending'
              }`}
            >
              <div className="timeline-head">
                <span className="timeline-title">{STEP_ROLE_LABELS[step.stepOrder] ?? `第 ${step.stepOrder} 步`}</span>
                {step.decision ? (
                  <StatusBadge label={DECISION_LABELS[step.decision]} color={DECISION_COLORS[step.decision]} />
                ) : (
                  <StatusBadge
                    label={detail.status === 'PENDING' && detail.currentStep === step.stepOrder ? '审批中' : '待处理'}
                    color={detail.status === 'PENDING' && detail.currentStep === step.stepOrder ? 'blue' : 'gray'}
                  />
                )}
              </div>
              <div className="timeline-body text-sm">
                {step.decidedByName && (
                  <div>
                    {step.decidedByName} · {fmtTime(step.decidedAt)}
                  </div>
                )}
                {step.comment && <div>意见：{step.comment}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {canDecide && (
        <div className="decision-zone">
          <div className="form-label" style={{ marginBottom: 10 }}>
            审批决策
          </div>
          <div className="btn-row">
            <button className="btn btn-success" onClick={() => onDecide(detail.id, 'APPROVE')}>
              ✓ 通过
            </button>
            <button className="btn btn-warning" onClick={() => onDecide(detail.id, 'RETURN')}>
              ↩ 退回修改
            </button>
            <button className="btn btn-danger" onClick={() => onDecide(detail.id, 'REJECT')}>
              ✕ 驳回
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
