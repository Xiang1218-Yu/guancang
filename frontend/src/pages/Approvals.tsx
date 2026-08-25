import { useEffect, useState } from 'react';
import api, { LABELS } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Modal, fmtDate } from '../components';
import type { ApprovalRequest } from '../types';

export default function Approvals() {
  const { user } = useAuth();
  const [list, setList] = useState<ApprovalRequest[]>([]);
  const [onlyMine, setOnlyMine] = useState(true);
  const [detail, setDetail] = useState<ApprovalRequest | null>(null);
  const [decision, setDecision] = useState<'approve' | 'reject' | 'return'>('approve');
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState('');

  const canDecide = user?.role === 'manager' || user?.role === 'committee' || user?.role === 'admin';

  const load = () => {
    const roleQ = onlyMine && canDecide && user?.role !== 'admin' ? `?role=${user?.role}` : '';
    api.get(`/approvals${roleQ}`).then((r) => setList(r.data));
  };
  useEffect(() => { load(); }, [onlyMine]);

  const openDetail = (r: ApprovalRequest) => {
    api.get(`/approvals/${r.id}`).then((res) => { setDetail(res.data); setDecision('approve'); setComment(''); setMsg(''); });
  };

  const submit = async () => {
    if (!detail) return;
    setMsg('');
    try {
      await api.post(`/approvals/${detail.id}/decide`, { decision, comment });
      setDetail(null);
      load();
    } catch (e: any) {
      setMsg(e.response?.data?.message || '处理失败');
    }
  };

  const currentStep = (r: ApprovalRequest) => r.steps?.find((s) => s.sequence === r.currentStep);
  const myTurn = (r: ApprovalRequest) => {
    if (r.status !== 'pending') return false;
    const cs = currentStep(r);
    return user?.role === 'admin' || cs?.approverRole === user?.role;
  };

  return (
    <div>
      <div className="page-head spread">
        <div>
          <h2>审批队列</h2>
          <p>多角色审批修复计划，支持通过、否决与退回再提交</p>
        </div>
        {canDecide && (
          <label className="row small" style={{ gap: 6 }}>
            <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} style={{ width: 'auto' }} />
            仅显示待我处理
          </label>
        )}
      </div>

      <div className="card">
        {list.length === 0 ? <Empty text="没有符合条件的审批单" /> : (
          <table>
            <thead>
              <tr><th>藏品</th><th>计划</th><th>版本</th><th>当前步骤</th><th>状态</th><th>提交人</th><th>提交时间</th><th></th></tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const cs = currentStep(r);
                return (
                  <tr key={r.id}>
                    <td>{r.plan?.collection?.name || '-'}</td>
                    <td style={{ fontWeight: 600 }}>{r.plan?.title}</td>
                    <td>v{r.planVersion}</td>
                    <td>{r.status === 'pending' ? <>第{r.currentStep}步 · <Badge kind="role" value={cs?.approverRole} /></> : '-'}</td>
                    <td><Badge kind="approvalStatus" value={r.status} /></td>
                    <td>{r.submittedBy}</td>
                    <td className="small muted">{fmtDate(r.createdAt)}</td>
                    <td>
                      <button className="btn ghost sm" onClick={() => openDetail(r)}>
                        {myTurn(r) ? '处理' : '查看'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {detail && (
        <Modal title={`审批 · ${detail.plan?.title || ''}`} onClose={() => setDetail(null)} wide>
          <div className="spread">
            <div>
              <div><b>藏品：</b>{detail.plan?.collection?.name}</div>
              <div className="small muted">计划版本 v{detail.planVersion} · 提交人 {detail.submittedBy}</div>
            </div>
            <Badge kind="approvalStatus" value={detail.status} />
          </div>
          {detail.note && <p className="small mt">提交说明：{detail.note}</p>}

          {detail.plan?.rationale && (
            <div className="phase-item mt">
              <div className="section-title" style={{ margin: 0 }}>方案理由</div>
              <div className="small">{detail.plan.rationale}</div>
            </div>
          )}

          <div className="section-title mt">审批步骤</div>
          <div className="timeline">
            {detail.steps.map((s) => (
              <div key={s.id} className={`tl-item ${s.decision === 'approve' ? 'approve' : s.decision === 'return' ? 'return' : s.decision === 'reject' ? 'reject' : ''}`}>
                <div className="tl-title">
                  第{s.sequence}步 · {LABELS.role[s.approverRole]} <Badge kind="decision" value={s.decision} />
                </div>
                {s.decidedBy && <div className="small muted">{s.decidedBy} · {fmtDate(s.decidedAt)}</div>}
                {s.comment && <div className="small">意见：{s.comment}</div>}
              </div>
            ))}
          </div>

          {myTurn(detail) && (
            <div className="phase-item mt">
              <div className="section-title" style={{ margin: 0 }}>我的决定</div>
              <div className="row mb mt">
                <label className="row small" style={{ gap: 4 }}><input type="radio" style={{ width: 'auto' }} checked={decision === 'approve'} onChange={() => setDecision('approve')} /> 通过</label>
                <label className="row small" style={{ gap: 4 }}><input type="radio" style={{ width: 'auto' }} checked={decision === 'return'} onChange={() => setDecision('return')} /> 退回再提交</label>
                <label className="row small" style={{ gap: 4 }}><input type="radio" style={{ width: 'auto' }} checked={decision === 'reject'} onChange={() => setDecision('reject')} /> 否决</label>
              </div>
              <textarea placeholder="审批意见" value={comment} onChange={(e) => setComment(e.target.value)} />
              {msg && <div className="err">{msg}</div>}
              <div className="row mt" style={{ justifyContent: 'flex-end' }}>
                <button className={`btn ${decision === 'approve' ? 'ok' : decision === 'reject' ? 'danger' : 'warn'}`} onClick={submit}>
                  确认{LABELS.decision[decision]}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
