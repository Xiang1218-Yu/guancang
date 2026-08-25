import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { LABELS } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Modal, fmtDate } from '../components';
import type { Collection, RestorationPlan, PlanPhase, Assessment } from '../types';

const emptyPhase = (seq: number): PlanPhase => ({
  sequence: seq, name: '', description: '', method: '', plannedMaterials: '', estimatedDays: 0,
});

export default function PlanEditor() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [cid, setCid] = useState(sp.get('collectionId') || '');
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [selected, setSelected] = useState<RestorationPlan | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [editing, setEditing] = useState(false);
  const [submitFor, setSubmitFor] = useState<RestorationPlan | null>(null);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');

  const [form, setForm] = useState<any>({ phases: [emptyPhase(1)] });

  const loadPlans = (collectionId: string) => {
    const q = collectionId ? `?collectionId=${collectionId}` : '';
    api.get(`/plans${q}`).then((r) => setPlans(r.data));
  };

  useEffect(() => {
    api.get('/collections').then((r) => {
      setCollections(r.data);
      const initial = sp.get('collectionId') || (r.data[0]?.id ?? '');
      setCid(initial);
    });
    const planId = sp.get('planId');
    if (planId) api.get(`/plans/${planId}`).then((r) => { setSelected(r.data); setCid(r.data.collectionId); });
  }, []);

  useEffect(() => { if (cid) { loadPlans(cid); api.get(`/collections/${cid}/assessments`).then((r) => setAssessments(r.data)); } }, [cid]);

  const canEdit = user?.role === 'restorer' || user?.role === 'admin';

  const openCreate = () => {
    setForm({ collectionId: cid, title: '', objective: '', rationale: '', assessmentId: '', phases: [emptyPhase(1)] });
    setEditing(true);
  };
  const openEdit = (p: RestorationPlan) => {
    setForm({
      id: p.id, collectionId: p.collectionId, title: p.title, objective: p.objective || '',
      rationale: p.rationale || '', assessmentId: p.assessmentId || '',
      phases: p.phases.length ? p.phases.map((ph) => ({ ...ph })) : [emptyPhase(1)],
    });
    setEditing(true);
  };

  const addPhase = () => setForm({ ...form, phases: [...form.phases, emptyPhase(form.phases.length + 1)] });
  const updPhase = (i: number, k: string, v: any) => {
    const ps = [...form.phases]; ps[i] = { ...ps[i], [k]: v }; setForm({ ...form, phases: ps });
  };
  const rmPhase = (i: number) => {
    const ps = form.phases.filter((_: any, j: number) => j !== i).map((p: PlanPhase, idx: number) => ({ ...p, sequence: idx + 1 }));
    setForm({ ...form, phases: ps });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      const payload = {
        title: form.title, objective: form.objective, rationale: form.rationale,
        assessmentId: form.assessmentId || undefined, phases: form.phases,
      };
      if (form.id) {
        await api.patch(`/plans/${form.id}`, payload);
      } else {
        await api.post('/plans', { ...payload, collectionId: form.collectionId });
      }
      setEditing(false);
      loadPlans(cid);
      if (selected?.id === form.id) api.get(`/plans/${form.id}`).then((r) => setSelected(r.data));
    } catch (e: any) {
      setMsg(e.response?.data?.message || '保存失败');
    }
  };

  const doSubmit = async () => {
    if (!submitFor) return;
    try {
      await api.post(`/plans/${submitFor.id}/submit`, { note });
      setSubmitFor(null); setNote('');
      loadPlans(cid);
      if (selected?.id === submitFor.id) api.get(`/plans/${submitFor.id}`).then((r) => setSelected(r.data));
    } catch (e: any) {
      setMsg(e.response?.data?.message || '提交失败');
    }
  };

  const view = (p: RestorationPlan) => api.get(`/plans/${p.id}`).then((r) => setSelected(r.data));

  return (
    <div>
      <div className="page-head">
        <h2>计划编辑</h2>
        <p>分阶段编制修复计划，提交多角色审批，处理退回再提交</p>
      </div>

      <div className="card">
        <div className="row spread">
          <label className="field" style={{ margin: 0, minWidth: 320 }}>
            <span>选择藏品</span>
            <select value={cid} onChange={(e) => { setCid(e.target.value); setSelected(null); }}>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.accessionNumber} · {c.name}</option>)}
            </select>
          </label>
          {canEdit && <button className="btn" onClick={openCreate} disabled={!cid}>+ 新建修复计划</button>}
        </div>
      </div>

      <div className="grid c2">
        <div className="card">
          <h3>计划列表</h3>
          {plans.length === 0 ? <Empty text="暂无修复计划" /> : (
            <table>
              <thead><tr><th>标题</th><th>版本</th><th>状态</th><th></th></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600 }}>{p.title}</td>
                    <td>v{p.version}</td>
                    <td><Badge kind="planStatus" value={p.status} /></td>
                    <td><a onClick={() => view(p)} style={{ cursor: 'pointer' }}>查看</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h3>计划详情</h3>
          {!selected ? <Empty text="从左侧选择一个计划查看" /> : (
            <div>
              <div className="spread">
                <strong>{selected.title} <span className="muted small">v{selected.version}</span></strong>
                <Badge kind="planStatus" value={selected.status} />
              </div>
              {selected.objective && <p className="small mt"><b>目标：</b>{selected.objective}</p>}
              {selected.rationale && <p className="small"><b>方案理由：</b>{selected.rationale}</p>}

              <div className="section-title mt">修复阶段</div>
              {selected.phases.map((ph) => (
                <div key={ph.id} className="phase-item">
                  <div className="spread">
                    <strong>阶段 {ph.sequence}：{ph.name}</strong>
                    <Badge kind="phaseStatus" value={ph.status} />
                  </div>
                  {ph.description && <div className="small">{ph.description}</div>}
                  <div className="small muted mt">
                    {ph.method && <>方法：{ph.method} · </>}
                    {ph.plannedMaterials && <>拟用材料：{ph.plannedMaterials} · </>}
                    预计 {ph.estimatedDays || 0} 天
                  </div>
                </div>
              ))}

              {canEdit && (selected.status === 'draft' || selected.status === 'returned') && (
                <div className="row mt">
                  <button className="btn ghost sm" onClick={() => openEdit(selected)}>编辑</button>
                  <button className="btn sm" onClick={() => setSubmitFor(selected)}>
                    {selected.status === 'returned' ? '退回后再提交' : '提交审批'}
                  </button>
                </div>
              )}

              {selected.approvals && selected.approvals.length > 0 && (
                <>
                  <div className="section-title mt">审批历史</div>
                  <div className="timeline">
                    {[...selected.approvals].sort((a, b) => b.planVersion - a.planVersion).map((ap) => (
                      <div key={ap.id} className="tl-item">
                        <div className="tl-time">v{ap.planVersion} · {fmtDate(ap.createdAt)}</div>
                        <div className="tl-title">提交 <Badge kind="approvalStatus" value={ap.status} /></div>
                        {ap.note && <div className="small muted">说明：{ap.note}</div>}
                        {ap.steps.map((s) => (
                          <div key={s.id} className="small" style={{ marginLeft: 8 }}>
                            {LABELS.role[s.approverRole]}：<Badge kind="decision" value={s.decision} />
                            {s.comment && <span className="muted"> — {s.comment}</span>}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {editing && (
        <Modal title={form.id ? '编辑修复计划' : '新建修复计划'} onClose={() => setEditing(false)} wide>
          <form onSubmit={save}>
            <label className="field"><span>计划标题 *</span>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            <label className="field"><span>关联状况评估</span>
              <select value={form.assessmentId} onChange={(e) => setForm({ ...form, assessmentId: e.target.value })}>
                <option value="">（不关联）</option>
                {assessments.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
            </label>
            <label className="field"><span>修复目标</span>
              <textarea value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} />
            </label>
            <label className="field"><span>方案理由（为什么采用该方案）</span>
              <textarea value={form.rationale} onChange={(e) => setForm({ ...form, rationale: e.target.value })} />
            </label>

            <div className="spread mb">
              <div className="section-title" style={{ margin: 0 }}>修复阶段</div>
              <button type="button" className="btn ghost sm" onClick={addPhase}>+ 添加阶段</button>
            </div>
            {form.phases.map((ph: PlanPhase, i: number) => (
              <div key={i} className="phase-item">
                <div className="spread mb">
                  <strong>阶段 {i + 1}</strong>
                  {form.phases.length > 1 && <button type="button" className="btn ghost sm" onClick={() => rmPhase(i)}>删除</button>}
                </div>
                <div className="grid c2">
                  <label className="field"><span>阶段名称 *</span>
                    <input required value={ph.name} onChange={(e) => updPhase(i, 'name', e.target.value)} />
                  </label>
                  <label className="field"><span>预计工期（天）</span>
                    <input type="number" min={0} value={ph.estimatedDays || 0} onChange={(e) => updPhase(i, 'estimatedDays', Number(e.target.value))} />
                  </label>
                </div>
                <label className="field"><span>阶段说明</span>
                  <textarea value={ph.description} onChange={(e) => updPhase(i, 'description', e.target.value)} />
                </label>
                <div className="grid c2">
                  <label className="field"><span>方法/技术</span>
                    <input value={ph.method} onChange={(e) => updPhase(i, 'method', e.target.value)} />
                  </label>
                  <label className="field"><span>拟用材料</span>
                    <input value={ph.plannedMaterials} onChange={(e) => updPhase(i, 'plannedMaterials', e.target.value)} />
                  </label>
                </div>
              </div>
            ))}
            {msg && <div className="err">{msg}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn ghost" onClick={() => setEditing(false)}>取消</button>
              <button className="btn">保存</button>
            </div>
          </form>
        </Modal>
      )}

      {submitFor && (
        <Modal title="提交审批" onClose={() => setSubmitFor(null)}>
          <p className="small muted">将提交计划「{submitFor.title}」进入 藏品管理员 → 学术委员会 审批流程。</p>
          <label className="field"><span>提交说明</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="向审批人说明本次提交要点" />
          </label>
          {msg && <div className="err">{msg}</div>}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn ghost" onClick={() => setSubmitFor(null)}>取消</button>
            <button className="btn" onClick={doSubmit}>确认提交</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
