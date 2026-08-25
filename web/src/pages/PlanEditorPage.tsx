import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  api, Collection, fmtDate, fmtDateTime, PLAN_STATUS_LABEL, PlanPhase, PlanVersion,
  APPROVAL_STATUS_LABEL, ROLE_LABEL, RestorationPlan, STEP_STATUS_LABEL,
} from '../api';
import { Btn, Card, Empty, ErrorNote, OkNote, StatusBadge } from '../components/ui';
import { useAuth } from '../auth';

interface PhaseForm {
  name: string;
  objective: string;
  steps: string;
  plannedMaterials: string;
  plannedStartDate: string;
  plannedEndDate: string;
}

const emptyPhase = (): PhaseForm => ({
  name: '', objective: '', steps: '', plannedMaterials: '', plannedStartDate: '', plannedEndDate: '',
});

export default function PlanEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [plan, setPlan] = useState<RestorationPlan | null>(null);
  const [collectionId, setCollectionId] = useState(search.get('collectionId') || '');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [phases, setPhases] = useState<PhaseForm[]>([emptyPhase()]);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState('');
  const [versions, setVersions] = useState<PlanVersion[]>([]);

  const loadVersions = (planId: string) =>
    api<PlanVersion[]>(`/plans/${planId}/versions`).then(setVersions).catch(() => {});

  const isNew = !id;
  const editable = (isNew || plan?.status === 'DRAFT' || plan?.status === 'REJECTED') && user?.role === 'RESTORER';

  useEffect(() => {
    api<Collection[]>('/collections').then((c) => {
      setCollections(c);
      if (!collectionId && c[0]) setCollectionId(c[0].id);
    });
    if (id) {
      api<RestorationPlan>(`/plans/${id}`).then((p) => {
        setPlan(p);
        setCollectionId(p.collectionId);
        setTitle(p.title);
        setSummary(p.summary || '');
        setPhases(
          (p.phases || []).map((ph) => ({
            name: ph.name, objective: ph.objective || '', steps: ph.steps || '',
            plannedMaterials: ph.plannedMaterials || '',
            plannedStartDate: ph.plannedStartDate || '', plannedEndDate: ph.plannedEndDate || '',
          })),
        );
        loadVersions(p.id);
      }).catch((e) => setErr(e.message));
    }
  }, [id]);

  const setPhase = (i: number, patch: Partial<PhaseForm>) => {
    setPhases((ps) => ps.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  };
  const movePhase = (i: number, dir: -1 | 1) => {
    setPhases((ps) => {
      const next = [...ps];
      const j = i + dir;
      if (j < 0 || j >= next.length) return ps;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const payload = () => ({
    collectionId,
    title,
    summary,
    phases: phases
      .filter((p) => p.name.trim())
      .map((p, i) => ({ ...p, sequence: i + 1 })),
  });

  const saveDraft = async () => {
    setErr('');
    try {
      const body = JSON.stringify(payload());
      if (isNew) {
        const created = await api<RestorationPlan>('/plans', { method: 'POST', body });
        setOk('草稿已保存');
        navigate(`/plans/${created.id}`);
      } else {
        await api(`/plans/${id}`, { method: 'PATCH', body });
        setOk('修改已保存');
        const fresh = await api<RestorationPlan>(`/plans/${id}`);
        setPlan(fresh);
      }
      setTimeout(() => setOk(''), 3000);
    } catch (e: any) { setErr(e.message); }
  };

  const submitPlan = async () => {
    setSubmitting(true);
    setErr('');
    try {
      // 提交前先保存修改
      if (plan && (plan.status === 'DRAFT' || plan.status === 'REJECTED')) {
        await api(`/plans/${id}`, { method: 'PATCH', body: JSON.stringify(payload()) });
      } else if (isNew) {
        const created = await api<RestorationPlan>('/plans', { method: 'POST', body: JSON.stringify(payload()) });
        await api(`/plans/${created.id}/submit`, { method: 'POST', body: JSON.stringify({ note }) });
        navigate(`/plans/${created.id}`);
        setSubmitting(false);
        return;
      }
      await api(`/plans/${id}/submit`, { method: 'POST', body: JSON.stringify({ note }) });
      const fresh = await api<RestorationPlan>(`/plans/${id}`);
      setPlan(fresh);
      if (id) loadVersions(id);
      setNote('');
      setOk('已提交审批，流程：藏品管理员 → 学术委员会');
      setTimeout(() => setOk(''), 4000);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const lastRejection = plan?.approvals
    ?.flatMap((a) => a.steps || [])
    .filter((s) => s.status === 'REJECTED')
    .sort((a, b) => (a.decidedAt! > b.decidedAt! ? -1 : 1))[0];

  return (
    <div>
      <ErrorNote message={err} />
      <OkNote message={ok} />

      <Card>
        <div className="card-title-row">
          <h3 style={{ margin: 0 }}>{isNew ? '新建修复计划' : `修复计划 v${plan?.version}`}</h3>
          {plan && <StatusBadge status={plan.status} map={PLAN_STATUS_LABEL} />}
          <div style={{ marginLeft: 'auto' }}>
            {plan && <Link className="btn" to={`/collections/${plan.collectionId}`}>返回藏品</Link>}
          </div>
        </div>

        {plan?.status === 'REJECTED' && lastRejection && (
          <div className="toast-err" style={{ marginBottom: 12 }}>
            第 {plan.approvals?.[0]?.round || ''} 轮审批被{ROLE_LABEL[lastRejection.role]}退回：
            {lastRejection.comment || '（无意见）'}
            <div className="small">请根据意见修改后重新提交，系统将开启新一轮审批并保留全部历史记录。</div>
          </div>
        )}

        <div className="grid grid-2">
          <div className="field">
            <label>所属藏品 *</label>
            <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} disabled={!isNew || !editable}>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}（{c.accessionNo}）</option>)}
            </select>
          </div>
          <div className="field">
            <label>计划标题 *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} disabled={!editable} placeholder="如：青花罐裂隙加固与补釉修复方案" />
          </div>
        </div>
        <div className="field">
          <label>方案概述</label>
          <textarea value={summary} onChange={(e) => setSummary(e.target.value)} disabled={!editable} placeholder="修复原则、技术路线、预期效果…" />
        </div>
      </Card>

      <Card title={`分阶段修复方案（${phases.filter((p) => p.name.trim()).length} 个阶段）`}
        extra={editable && <Btn size="sm" onClick={() => setPhases([...phases, emptyPhase()])}>＋ 添加阶段</Btn>}>
        {phases.map((ph, i) => (
          <div key={i} className="phase-card">
            <div className="ph-head">
              <div className="phase-num">{i + 1}</div>
              <input
                style={{ flex: 1, fontWeight: 700, padding: '6px 10px', border: '1px solid var(--line)', borderRadius: 8 }}
                placeholder={`阶段 ${i + 1} 名称，如：胎体裂隙加固`}
                value={ph.name}
                disabled={!editable}
                onChange={(e) => setPhase(i, { name: e.target.value })}
              />
              {editable && (
                <span>
                  <Btn size="sm" variant="ghost" onClick={() => movePhase(i, -1)}>↑</Btn>
                  <Btn size="sm" variant="ghost" onClick={() => movePhase(i, 1)}>↓</Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setPhases(phases.filter((_, idx) => idx !== i))}>删除</Btn>
                </span>
              )}
            </div>
            <div className="field">
              <label>阶段目标</label>
              <input value={ph.objective} disabled={!editable} onChange={(e) => setPhase(i, { objective: e.target.value })} />
            </div>
            <div className="field">
              <label>操作步骤（每行一条）</label>
              <textarea value={ph.steps} disabled={!editable} onChange={(e) => setPhase(i, { steps: e.target.value })} />
            </div>
            <div className="field">
              <label>拟用材料</label>
              <textarea style={{ minHeight: 48 }} value={ph.plannedMaterials} disabled={!editable} onChange={(e) => setPhase(i, { plannedMaterials: e.target.value })} />
            </div>
            <div className="row">
              <div className="field" style={{ minWidth: 160 }}>
                <label>计划开始</label>
                <input type="date" value={ph.plannedStartDate} disabled={!editable} onChange={(e) => setPhase(i, { plannedStartDate: e.target.value })} />
              </div>
              <div className="field" style={{ minWidth: 160 }}>
                <label>计划完成</label>
                <input type="date" value={ph.plannedEndDate} disabled={!editable} onChange={(e) => setPhase(i, { plannedEndDate: e.target.value })} />
              </div>
            </div>
          </div>
        ))}
      </Card>

      {editable && (
        <Card title="保存与提交">
          <div className="field">
            <label>提交说明（给审批人）</label>
            <textarea style={{ minHeight: 56 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="本轮修改要点 / 需重点关注的问题…" />
          </div>
          <div className="row">
            <Btn onClick={saveDraft} disabled={!title || !collectionId}>💾 保存草稿</Btn>
            <Btn variant="primary" onClick={submitPlan} disabled={!title || !collectionId || submitting}>
              {plan?.status === 'REJECTED' ? '重新提交审批' : '提交审批（管理员 → 学术委员会）'}
            </Btn>
          </div>
        </Card>
      )}

      {/* 不可变版本快照 */}
      {!isNew && (
        <Card title={`版本快照（${versions.length} 个不可变版本，审批/复查/导出均引用对应版本）`}>
          {versions.length === 0 && <Empty text="尚未提交，未生成版本快照" />}
          {versions.map((v) => (
            <div key={v.id} className="phase-card">
              <div className="ph-head">
                <b>v{v.version}</b>
                <StatusBadge status={v.approvalStatus || 'DRAFT'} map={{ ...APPROVAL_STATUS_LABEL, DRAFT: '草稿' }} />
                <span className="muted small" style={{ marginLeft: 'auto' }}>
                  提交于 {fmtDateTime(v.submittedAt)} · {v.submittedBy?.name}
                </span>
              </div>
              <div className="small" style={{ marginBottom: 6 }}>{v.summary}</div>
              <table className="tbl">
                <thead><tr><th>#</th><th>阶段</th><th>目标</th><th>拟用材料</th><th>计划周期</th></tr></thead>
                <tbody>
                  {[...(v.phasesSnapshot || [])].sort((a, b) => a.sequence - b.sequence).map((ph) => (
                    <tr key={ph.sequence}>
                      <td>{ph.sequence}</td>
                      <td><b>{ph.name}</b></td>
                      <td className="small">{ph.objective || '—'}</td>
                      <td className="small">{ph.plannedMaterials || '—'}</td>
                      <td className="small">{fmtDate(ph.plannedStartDate)} ~ {fmtDate(ph.plannedEndDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </Card>
      )}

      {/* 审批历程 */}
      <Card title="审批历程">
        {!plan?.approvals || plan.approvals.length === 0 ? (
          <Empty text="尚未提交审批" />
        ) : (
          [...plan.approvals]
            .sort((a, b) => a.round - b.round)
            .map((a) => (
              <div key={a.id} className="phase-card">
                <div className="ph-head">
                  <b>第 {a.round} 轮审批</b>
                  <StatusBadge status={a.status} map={APPROVAL_STATUS_LABEL} />
                  <span className="muted small" style={{ marginLeft: 'auto' }}>
                    发起 {fmtDateTime(a.createdAt)}{a.completedAt ? ` · 结束 ${fmtDateTime(a.completedAt)}` : ''}
                  </span>
                </div>
                {a.submitNote && <div className="small muted" style={{ marginBottom: 8 }}>提交说明：{a.submitNote}</div>}
                <table className="tbl">
                  <thead><tr><th>节点</th><th>审批角色</th><th>状态</th><th>审批人</th><th>意见</th><th>时间</th></tr></thead>
                  <tbody>
                    {(a.steps || []).map((s) => (
                      <tr key={s.id}>
                        <td>{s.sequence}</td>
                        <td>{ROLE_LABEL[s.role]}</td>
                        <td><StatusBadge status={s.status === 'PENDING' ? 'PENDING-step' : s.status} map={STEP_STATUS_LABEL} /></td>
                        <td>{s.decidedBy?.name || '—'}</td>
                        <td className="small">{s.comment || '—'}</td>
                        <td className="small">{s.decidedAt ? fmtDateTime(s.decidedAt) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
        )}
      </Card>
    </div>
  );
}
