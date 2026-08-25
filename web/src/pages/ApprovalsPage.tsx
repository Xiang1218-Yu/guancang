import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  api, Approval, APPROVAL_STATUS_LABEL, fmtDateTime, QueueItem, ROLE_LABEL, STEP_STATUS_LABEL,
} from '../api';
import { Btn, Card, Empty, ErrorNote, OkNote, StatusBadge } from '../components/ui';
import { useAuth } from '../auth';

export default function ApprovalsPage() {
  const { user } = useAuth();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [history, setHistory] = useState<Approval[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const load = async () => {
    const [q, h] = await Promise.all([
      api<QueueItem[]>('/approvals/queue'),
      api<Approval[]>('/approvals'),
    ]);
    setQueue(q);
    setHistory(h);
  };

  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  const decide = async (stepId: string, decision: 'APPROVED' | 'REJECTED') => {
    setErr(''); setOk('');
    try {
      const res = await api<{ result: string; nextRole?: string }>(`/approvals/steps/${stepId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, comment: comments[stepId] || '' }),
      });
      setOk(
        res.result === 'APPROVED' ? '审批完成：该计划已获批准'
        : res.result === 'FORWARDED' ? `已通过，流程流转至${ROLE_LABEL[res.nextRole as keyof typeof ROLE_LABEL]}`
        : '已退回，修复师修改后可重新提交',
      );
      setComments({});
      load();
      setTimeout(() => setOk(''), 4000);
    } catch (e: any) { setErr(e.message); }
  };

  const canDecide = user?.role === 'MANAGER' || user?.role === 'COMMITTEE';

  return (
    <div>
      <ErrorNote message={err} />
      <OkNote message={ok} />

      <Card title={`待我审批（${queue.length}）`}>
        {queue.length === 0 && <Empty text={canDecide ? '当前没有需要您处理的审批' : '审批由藏品管理员与学术委员会处理'} />}
        {queue.map((q) => (
          <div key={q.step.id} className="phase-card">
            <div className="ph-head">
              <span className="badge badge-SUBMITTED">第 {q.approval.round} 轮 · 节点 {q.step.sequence}</span>
              <Link to={`/plans/${q.plan.id}`} style={{ fontWeight: 700 }}>{q.plan.title}</Link>
              <span className="muted small" style={{ marginLeft: 'auto' }}>
                <Link to={`/collections/${q.collection.id}`}>{q.collection.name}</Link> · {q.approval.initiatedBy?.name} 发起于 {fmtDateTime(q.approval.createdAt)}
              </span>
            </div>
            <div className="small muted" style={{ marginBottom: 6 }}>{q.approval.planVersion?.summary || q.plan.summary}</div>
            {q.approval.planVersion && (
              <div className="small" style={{ marginBottom: 6, color: '#6e532c' }}>
                审批依据：第 {q.approval.round} 轮提交时固化的 v{q.approval.planVersion.version} 版本（不可变快照）
              </div>
            )}
            <div className="small" style={{ marginBottom: 6 }}>
              <b>该版本修复阶段（{q.approval.planVersion?.phasesSnapshot?.length || q.plan.phases?.length || 0}）：</b>
              {(q.approval.planVersion?.phasesSnapshot || q.plan.phases || []).map((p: any) => `阶段${p.sequence} ${p.name}`).join('；')}
            </div>
            {q.approval.submitNote && <div className="small" style={{ color: '#6e532c', marginBottom: 8 }}>提交说明：{q.approval.submitNote}</div>}

            {/* 流程节点状态 */}
            <div className="row" style={{ marginBottom: 10 }}>
              {(q.approval.steps || []).map((s) => (
                <span key={s.id} className="small" style={{
                  padding: '3px 10px', borderRadius: 999,
                  background: s.status === 'APPROVED' ? '#e3f2e9' : s.status === 'REJECTED' ? '#fbe7e4' : s.id === q.step.id ? '#fff3df' : '#f0ede6',
                  color: s.status === 'APPROVED' ? 'var(--green)' : s.status === 'REJECTED' ? 'var(--red)' : 'var(--ink-soft)',
                }}>
                  {ROLE_LABEL[s.role]}：{STEP_STATUS_LABEL[s.status]}{s.decidedBy ? `（${s.decidedBy.name}）` : ''}
                </span>
              ))}
            </div>

            {canDecide && (
              <>
                <div className="field">
                  <label>审批意见</label>
                  <textarea
                    style={{ minHeight: 52 }}
                    value={comments[q.step.id] || ''}
                    onChange={(e) => setComments({ ...comments, [q.step.id]: e.target.value })}
                    placeholder="通过时可填写条件，退回时请说明修改要求…"
                  />
                </div>
                <div className="row">
                  <Btn variant="danger" onClick={() => decide(q.step.id, 'REJECTED')}>退回（需修复师修改）</Btn>
                  <Btn variant="primary" onClick={() => decide(q.step.id, 'APPROVED')}>
                    {q.step.sequence < (q.approval.steps?.length || 0) ? '通过，流转下一节点' : '通过，完成审批'}
                  </Btn>
                </div>
              </>
            )}
          </div>
        ))}
      </Card>

      <Card title="全部审批记录">
        <table className="tbl">
          <thead><tr><th>计划</th><th>轮次</th><th>状态</th><th>发起</th><th>节点结论</th><th>时间</th></tr></thead>
          <tbody>
            {history.map((a) => (
              <tr key={a.id}>
                <td><Link to={`/plans/${a.planId}`}>{a.plan?.title || a.planId}</Link><div className="muted small">{a.plan?.collection?.name}</div></td>
                <td>第 {a.round} 轮</td>
                <td><StatusBadge status={a.status} map={APPROVAL_STATUS_LABEL} /></td>
                <td className="small">{a.initiatedBy?.name}</td>
                <td className="small">
                  {(a.steps || []).map((s) => (
                    <div key={s.id}>
                      {ROLE_LABEL[s.role]}：{STEP_STATUS_LABEL[s.status]}
                      {s.comment ? `「${s.comment.slice(0, 30)}${s.comment.length > 30 ? '…' : ''}」` : ''}
                    </div>
                  ))}
                </td>
                <td className="small">{fmtDateTime(a.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
