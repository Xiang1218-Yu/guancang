import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  api, apiUpload, assetUrl, Collection, ConditionReport, EnvironmentObservation, EvidenceExport,
  fmtDate, fmtDateTime, GRADE_LABEL, InspectionImage, MaterialBatch, OperationLog,
  PLAN_STATUS_LABEL, RestorationPlan, ReviewRecord,
} from '../api';
import { Btn, Card, Empty, ErrorNote, Modal, OkNote, StatusBadge, Tabs, todayStr } from '../components/ui';
import { useAuth } from '../auth';

type Detail = Collection & { images: InspectionImage[]; reports: ConditionReport[] };

export default function CollectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [tab, setTab] = useState('info');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [materials, setMaterials] = useState<MaterialBatch[]>([]);
  const [operations, setOperations] = useState<OperationLog[]>([]);
  const [envs, setEnvs] = useState<EnvironmentObservation[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [exports, setExports] = useState<EvidenceExport[]>([]);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const [showMaterial, setShowMaterial] = useState(false);
  const [showOperation, setShowOperation] = useState(false);
  const [showEnv, setShowEnv] = useState(false);
  const [showReview, setShowReview] = useState(false);

  const flash = (msg: string) => { setOk(msg); setTimeout(() => setOk(''), 3500); };

  const load = async () => {
    const d = await api<Detail>(`/collections/${id}`);
    setDetail(d);
    const [pl, mt, op, ev, rv, au, ex] = await Promise.all([
      api<RestorationPlan[]>(`/plans?collectionId=${id}`),
      api<MaterialBatch[]>(`/materials?collectionId=${id}`),
      api<OperationLog[]>(`/operations?collectionId=${id}`),
      api<EnvironmentObservation[]>(`/environment?collectionId=${id}`),
      api<ReviewRecord[]>(`/reviews?collectionId=${id}`),
      api<any[]>(`/audits?entityType=COLLECTION&entityId=${id}`),
      api<EvidenceExport[]>(`/evidence?collectionId=${id}`),
    ]);
    setPlans(pl); setMaterials(mt); setOperations(op); setEnvs(ev); setReviews(rv); setAudits(au); setExports(ex);
  };

  useEffect(() => { load().catch((e) => setErr(e.message)); }, [id]);

  if (!detail) return <div className="empty">{err ? err : '加载中…'}</div>;

  const isRestorer = user?.role === 'RESTORER';
  const isManager = user?.role === 'MANAGER';
  const isCommittee = user?.role === 'COMMITTEE';
  const approvedPlans = plans.filter((p) => p.status === 'APPROVED');

  const doExport = async () => {
    setErr('');
    try {
      const ex = await api<EvidenceExport>('/evidence', { method: 'POST', body: JSON.stringify({ collectionId: id }) });
      flash(`证据包已生成（${(ex.fileSize / 1024).toFixed(1)} KB），可到「证据导出」下载`);
      const exs = await api<EvidenceExport[]>(`/evidence?collectionId=${id}`);
      setExports(exs);
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <div>
      <ErrorNote message={err} />
      <OkNote message={ok} />
      <Card>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div className="muted small">{detail.accessionNo} · {detail.category} · {detail.period}</div>
            <h2 style={{ margin: '4px 0 8px' }}>{detail.name}</h2>
            <div className="small" style={{ color: '#6e532c' }}>{detail.conditionSummary}</div>
          </div>
          <Btn onClick={doExport}>📦 导出证据包</Btn>
          {(isRestorer || isManager) && <Link to="/plans/new"><Btn variant="primary">＋ 编制修复计划</Btn></Link>}
        </div>
        {exports.length > 0 && (
          <div className="small muted" style={{ marginTop: 10 }}>
            已导出 {exports.length} 份证据包，<Link to="/evidence">前往下载 →</Link>
          </div>
        )}
      </Card>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'info', label: '藏品档案' },
          { key: 'images', label: `检查影像(${detail.images.length})` },
          { key: 'reports', label: `状况评估(${detail.reports.length})` },
          { key: 'plans', label: `修复计划(${plans.length})` },
          { key: 'materials', label: `材料与操作(${materials.length}/${operations.length})` },
          { key: 'env', label: `环境观测(${envs.length})` },
          { key: 'reviews', label: `复查(${reviews.length})` },
          { key: 'audits', label: '审计轨迹' },
        ]}
      />

      {tab === 'info' && (
        <Card title="档案信息">
          <dl className="kv">
            <dt>馆藏编号</dt><dd>{detail.accessionNo}</dd>
            <dt>名称</dt><dd>{detail.name}</dd>
            <dt>类别 / 年代</dt><dd>{detail.category} / {detail.period || '—'}</dd>
            <dt>尺寸</dt><dd>{detail.dimensions || '—'}</dd>
            <dt>存放位置</dt><dd>{detail.location || '—'}</dd>
            <dt>描述</dt><dd>{detail.description || '—'}</dd>
          </dl>
        </Card>
      )}

      {tab === 'images' && <ImagesTab detail={detail} canUpload={isRestorer || isManager} onDone={() => { load(); flash('影像已上传到对象存储'); }} />}

      {tab === 'reports' && <ReportsTab reports={detail.reports} canAdd={isRestorer || isManager} collectionId={id!} onDone={() => { load(); flash('状况评估已登记'); }} />}

      {tab === 'plans' && (
        <Card title="修复计划" extra={isRestorer && <Link to="/plans/new"><Btn size="sm" variant="primary">新建计划</Btn></Link>}>
          {plans.length === 0 && <Empty text="尚无修复计划" />}
          {plans.map((p) => (
            <div key={p.id} className="phase-card">
              <div className="ph-head">
                <Link to={`/plans/${p.id}`} style={{ fontWeight: 700 }}>{p.title}</Link>
                <span className="muted small">v{p.version}</span>
                <StatusBadge status={p.status} map={PLAN_STATUS_LABEL} />
              </div>
              <div className="muted small">
                {p.phaseCount || p.phases?.length || 0} 个阶段 · 编制人 {p.createdBy?.name} · 更新 {fmtDateTime(p.updatedAt || p.createdAt)}
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'materials' && (
        <>
          <Card title="材料批次（可追溯使用情况）" extra={(isRestorer || isManager) && <Btn size="sm" variant="primary" onClick={() => setShowMaterial(true)}>＋ 登记材料</Btn>}>
            {materials.length === 0 && <Empty text="尚无材料批次" />}
            <table className="tbl">
              <thead><tr><th>材料</th><th>批号</th><th>厂商</th><th>数量</th><th>使用情况</th><th>安全信息</th></tr></thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td><b>{m.name}</b><div className="muted small">{m.specification}</div></td>
                    <td>{m.batchNo}</td>
                    <td>{m.manufacturer || '—'}</td>
                    <td>{m.quantity} {m.unit}</td>
                    <td className="small">
                      {m.usages?.length ? m.usages.map((u) => <div key={u.id}>· {u.title}（{fmtDate(u.operatedAt)} {u.operatorName}）</div>) : <span className="muted">未使用</span>}
                    </td>
                    <td className="small">{m.safetyNote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card title="操作日志" extra={isRestorer && <Btn size="sm" variant="primary" onClick={() => setShowOperation(true)}>＋ 登记操作</Btn>}>
            {operations.length === 0 && <Empty text="尚无操作日志" />}
            <ul className="timeline">
              {operations.map((o) => (
                <li key={o.id}>
                  <b>{o.title}</b> {o.phase && <span className="muted small">· 阶段：{o.phase.name}</span>}
                  <div className="small">{o.description}</div>
                  {o.materials && o.materials.length > 0 && (
                    <div className="small" style={{ color: '#6e532c' }}>
                      用料：{o.materials.map((mm) => `${mm.name}(${mm.batchNo})`).join('、')}
                    </div>
                  )}
                  <div className="tl-time">{fmtDateTime(o.operatedAt)} · {o.operator?.name}</div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {tab === 'env' && (
        <Card title="环境观测" extra={<Btn size="sm" variant="primary" onClick={() => setShowEnv(true)}>＋ 登记观测</Btn>}>
          {envs.length === 0 && <Empty text="尚无环境观测" />}
          <table className="tbl">
            <thead><tr><th>时间</th><th>温度(℃)</th><th>湿度(%RH)</th><th>光照(lux)</th><th>备注</th><th>观测人</th></tr></thead>
            <tbody>
              {[...envs].reverse().map((e) => (
                <tr key={e.id}>
                  <td>{fmtDateTime(e.observedAt)}</td>
                  <td>{e.temperature}</td>
                  <td>{e.humidity}</td>
                  <td>{e.lightLevel ?? '—'}</td>
                  <td className="small">{e.notes || '—'}</td>
                  <td className="small">{e.observer?.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'reviews' && (
        <Card title="复查记录（关联计划、审批与环境证据）" extra={(isManager || isCommittee) && <Btn size="sm" variant="primary" onClick={() => setShowReview(true)}>＋ 登记复查</Btn>}>
          {reviews.length === 0 && <Empty text="尚无复查记录" />}
          {reviews.map((r) => (
            <div key={r.id} className="phase-card">
              <div className="ph-head">
                <b>{fmtDate(r.reviewDate)} 复查</b>
                {r.newDamageFound ? <span className="badge badge-REJECTED">发现新损伤</span> : <span className="badge badge-APPROVED">未发现新损伤</span>}
                <span className="muted small" style={{ marginLeft: 'auto' }}>复查人 {r.reviewer?.name}</span>
              </div>
              <div className="small" style={{ marginBottom: 6 }}>对应计划：{r.plan?.title || '—'}{r.planVersion ? `（引用不可变版本 v${r.planVersion.version}）` : ''}</div>
              {r.newDamageFound && r.damageDescription && <div className="small" style={{ color: 'var(--red)', marginBottom: 6 }}>新损伤：{r.damageDescription}</div>}
              <div className="small">结论：{r.conclusion}</div>
              <div className="muted small" style={{ marginTop: 6 }}>
                关联证据：环境观测 {r.linkedEnvironmentIds?.length || 0} 条 · 审批记录 {r.linkedApprovalIds?.length || 0} 轮
                <Link to={`/plans/${r.planId}`} style={{ marginLeft: 10 }}>查看计划与审批 →</Link>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'audits' && (
        <Card title="藏品档案相关审计">
          {audits.length === 0 && <Empty text="暂无审计记录" />}
          <ul className="timeline">
            {audits.map((a) => (
              <li key={a.id}>
                <b>{a.actor?.name}</b> · <span className="muted small">{a.summary}</span>
                <div className="tl-time">{fmtDateTime(a.createdAt)}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {showMaterial && (
        <MaterialModal collectionId={id!} onClose={() => setShowMaterial(false)} onDone={() => { setShowMaterial(false); load(); flash('材料批次已登记'); }} />
      )}
      {showOperation && (
        <OperationModal collectionId={id!} plans={plans} materials={materials} onClose={() => setShowOperation(false)} onDone={() => { setShowOperation(false); load(); flash('操作日志已登记'); }} />
      )}
      {showEnv && (
        <EnvModal collectionId={id!} onClose={() => setShowEnv(false)} onDone={() => { setShowEnv(false); load(); flash('环境观测已登记'); }} />
      )}
      {showReview && (
        <ReviewModal collectionId={id!} plans={approvedPlans} envs={envs} onClose={() => setShowReview(false)} onDone={() => { setShowReview(false); load(); flash('复查记录已登记，证据链已关联'); }} />
      )}
    </div>
  );
}

/* ---------------- 影像上传 ---------------- */
function ImagesTab({ detail, canUpload, onDone }: { detail: Detail; canUpload: boolean; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState('initial');
  const [caption, setCaption] = useState('');
  const [err, setErr] = useState('');

  const upload = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    fd.append('caption', caption);
    try {
      await apiUpload(`/collections/${detail.id}/images`, fd);
      setFile(null); setCaption('');
      onDone();
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <div>
      <ErrorNote message={err} />
      {canUpload && (
        <Card title="上传检查影像（存入 S3 兼容对象存储）">
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ margin: 0, minWidth: 220 }}>
              <label>影像文件</label>
              <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>类型</label>
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="initial">初查</option>
                <option value="assessment">状况评估</option>
                <option value="during">修复中</option>
                <option value="review">复查</option>
              </select>
            </div>
            <div className="field" style={{ margin: 0, minWidth: 240 }}>
              <label>说明</label>
              <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="拍摄部位 / 病害说明" />
            </div>
            <Btn variant="primary" onClick={upload} disabled={!file}>上传</Btn>
          </div>
        </Card>
      )}
      <div className="img-grid">
        {detail.images.map((img) => (
          <div key={img.id} className="img-thumb">
            <img src={assetUrl(img.url)} alt={img.filename} />
            <div className="meta">
              <div>{img.caption || img.filename}</div>
              <div className="muted">{img.kind} · {fmtDateTime(img.createdAt)} · {img.uploadedBy?.name}</div>
            </div>
          </div>
        ))}
      </div>
      {detail.images.length === 0 && <Empty text="尚无检查影像" />}
    </div>
  );
}

/* ---------------- 状况评估登记 ---------------- */
function ReportsTab({ reports, canAdd, collectionId, onDone }: { reports: ConditionReport[]; canAdd: boolean; collectionId: string; onDone: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ assessedDate: todayStr(), grade: 'C', conditionDetail: '', recommendation: '' });
  const [err, setErr] = useState('');

  const submit = async () => {
    try {
      await api(`/collections/${collectionId}/reports`, { method: 'POST', body: JSON.stringify(form) });
      setShow(false);
      setForm({ assessedDate: todayStr(), grade: 'C', conditionDetail: '', recommendation: '' });
      onDone();
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <div>
      <ErrorNote message={err} />
      <div className="filter-bar">
        <div style={{ flex: 1 }} />
        {canAdd && <Btn variant="primary" onClick={() => setShow(!show)}>{show ? '收起' : '＋ 新增状况评估'}</Btn>}
      </div>
      {show && (
        <Card title="状况评估登记">
          <div className="row">
            <div className="field" style={{ minWidth: 180 }}>
              <label>评估日期</label>
              <input type="date" value={form.assessedDate} onChange={(e) => setForm({ ...form, assessedDate: e.target.value })} />
            </div>
            <div className="field" style={{ minWidth: 160 }}>
              <label>等级</label>
              <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
                {Object.entries(GRADE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label>现状 / 病害 *</label>
            <textarea value={form.conditionDetail} onChange={(e) => setForm({ ...form, conditionDetail: e.target.value })} />
          </div>
          <div className="field">
            <label>修复建议</label>
            <textarea value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} />
          </div>
          <Btn variant="primary" onClick={submit} disabled={!form.conditionDetail}>保存评估</Btn>
        </Card>
      )}
      {reports.map((r) => (
        <Card key={r.id}>
          <div className="card-title-row">
            <span className="badge badge-grade">{GRADE_LABEL[r.grade] || r.grade}</span>
            <span className="muted small" style={{ marginLeft: 'auto' }}>{fmtDate(r.assessedDate)} · {r.assessor?.name}</span>
          </div>
          <dl className="kv">
            <dt>现状病害</dt><dd>{r.conditionDetail}</dd>
            {r.recommendation && <><dt>修复建议</dt><dd>{r.recommendation}</dd></>}
          </dl>
        </Card>
      ))}
      {reports.length === 0 && <Empty text="暂无状况评估" />}
    </div>
  );
}

/* ---------------- 材料登记 ---------------- */
function MaterialModal({ collectionId, onClose, onDone }: { collectionId: string; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    collectionId, name: '', batchNo: '', manufacturer: '', specification: '',
    quantity: 1, unit: '件', receivedDate: todayStr(), usedDate: '', safetyNote: '', notes: '',
  });
  const [err, setErr] = useState('');
  const submit = async () => {
    try { await api('/materials', { method: 'POST', body: JSON.stringify(form) }); onDone(); }
    catch (e: any) { setErr(e.message); }
  };
  return (
    <Modal title="登记材料批次" onClose={onClose}>
      <ErrorNote message={err} />
      <div className="grid grid-2">
        <div className="field"><label>材料名称 *</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="如 骨胶 / 矿物颜料-石青" /></div>
        <div className="field"><label>批号 *</label><input value={form.batchNo} onChange={(e) => setForm({ ...form, batchNo: e.target.value })} /></div>
        <div className="field"><label>厂商</label><input value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} /></div>
        <div className="field"><label>规格</label><input value={form.specification} onChange={(e) => setForm({ ...form, specification: e.target.value })} /></div>
        <div className="field"><label>数量</label><input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></div>
        <div className="field"><label>单位</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
        <div className="field"><label>入库日期</label><input type="date" value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} /></div>
        <div className="field"><label>使用日期</label><input type="date" value={form.usedDate} onChange={(e) => setForm({ ...form, usedDate: e.target.value })} /></div>
      </div>
      <div className="field"><label>安全信息 / 配伍禁忌</label><textarea value={form.safetyNote} onChange={(e) => setForm({ ...form, safetyNote: e.target.value })} /></div>
      <div className="field"><label>备注</label><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      <div className="modal-actions"><Btn onClick={onClose}>取消</Btn><Btn variant="primary" onClick={submit} disabled={!form.name || !form.batchNo}>登记</Btn></div>
    </Modal>
  );
}

/* ---------------- 操作日志登记 ---------------- */
function OperationModal({ collectionId, plans, materials, onClose, onDone }: { collectionId: string; plans: RestorationPlan[]; materials: MaterialBatch[]; onClose: () => void; onDone: () => void }) {
  const planOptions = plans.filter((p) => p.status === 'APPROVED' || p.status === 'SUBMITTED');
  const [planId, setPlanId] = useState(planOptions[0]?.id || '');
  const plan = plans.find((p) => p.id === planId);
  const [phaseId, setPhaseId] = useState('');
  const [form, setForm] = useState({ title: '', description: '', operatedAt: new Date().toISOString().slice(0, 16) });
  const [matIds, setMatIds] = useState<string[]>([]);
  const [err, setErr] = useState('');

  const submit = async () => {
    try {
      await api('/operations', {
        method: 'POST',
        body: JSON.stringify({
          collectionId, planId: planId || undefined, phaseId: phaseId || undefined,
          title: form.title, description: form.description,
          materialBatchIds: matIds, operatedAt: new Date(form.operatedAt).toISOString(),
        }),
      });
      onDone();
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <Modal title="登记修复操作" onClose={onClose} width={720}>
      <ErrorNote message={err} />
      <div className="grid grid-2">
        <div className="field">
          <label>关联计划</label>
          <select value={planId} onChange={(e) => { setPlanId(e.target.value); setPhaseId(''); }}>
            <option value="">— 不关联 —</option>
            {planOptions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
        <div className="field">
          <label>关联阶段</label>
          <select value={phaseId} onChange={(e) => setPhaseId(e.target.value)}>
            <option value="">— 不关联 —</option>
            {plan?.phases?.map((ph) => <option key={ph.id} value={ph.id}>{ph.sequence}. {ph.name}</option>)}
          </select>
        </div>
      </div>
      <div className="field"><label>操作标题 *</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
      <div className="field"><label>操作描述 *</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
      <div className="field">
        <label>使用材料（可多选）</label>
        <div className="row">
          {materials.map((m) => (
            <label key={m.id} className="small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={matIds.includes(m.id)} onChange={() => setMatIds(matIds.includes(m.id) ? matIds.filter((x) => x !== m.id) : [...matIds, m.id])} />
              {m.name}（{m.batchNo}）
            </label>
          ))}
          {materials.length === 0 && <span className="muted small">本藏品暂无登记材料</span>}
        </div>
      </div>
      <div className="field"><label>操作时间</label><input type="datetime-local" value={form.operatedAt} onChange={(e) => setForm({ ...form, operatedAt: e.target.value })} /></div>
      <div className="modal-actions"><Btn onClick={onClose}>取消</Btn><Btn variant="primary" onClick={submit} disabled={!form.title || !form.description}>登记</Btn></div>
    </Modal>
  );
}

/* ---------------- 环境观测登记 ---------------- */
function EnvModal({ collectionId, onClose, onDone }: { collectionId: string; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    collectionId,
    observedAt: new Date().toISOString().slice(0, 16),
    temperature: 20, humidity: 50, lightLevel: 150, notes: '',
  });
  const [err, setErr] = useState('');
  const submit = async () => {
    try {
      await api('/environment', { method: 'POST', body: JSON.stringify({ ...form, observedAt: new Date(form.observedAt).toISOString() }) });
      onDone();
    } catch (e: any) { setErr(e.message); }
  };
  return (
    <Modal title="登记环境观测" onClose={onClose}>
      <ErrorNote message={err} />
      <div className="grid grid-3">
        <div className="field"><label>温度 (℃)</label><input type="number" step="0.1" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })} /></div>
        <div className="field"><label>湿度 (%RH)</label><input type="number" step="0.1" value={form.humidity} onChange={(e) => setForm({ ...form, humidity: Number(e.target.value) })} /></div>
        <div className="field"><label>光照 (lux)</label><input type="number" step="1" value={form.lightLevel} onChange={(e) => setForm({ ...form, lightLevel: Number(e.target.value) })} /></div>
      </div>
      <div className="field"><label>观测时间</label><input type="datetime-local" value={form.observedAt} onChange={(e) => setForm({ ...form, observedAt: e.target.value })} /></div>
      <div className="field"><label>备注</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      <div className="modal-actions"><Btn onClick={onClose}>取消</Btn><Btn variant="primary" onClick={submit}>登记</Btn></div>
    </Modal>
  );
}

/* ---------------- 复查登记 ---------------- */
function ReviewModal({ collectionId, plans, envs, onClose, onDone }: { collectionId: string; plans: RestorationPlan[]; envs: EnvironmentObservation[]; onClose: () => void; onDone: () => void }) {
  const [planId, setPlanId] = useState(plans[0]?.id || '');
  const [form, setForm] = useState({ reviewDate: todayStr(), newDamageFound: false, damageDescription: '', conclusion: '' });
  const [envIds, setEnvIds] = useState<string[]>(envs.slice(-4).map((e) => e.id));
  const [err, setErr] = useState('');

  const submit = async () => {
    try {
      await api('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          collectionId, planId, reviewDate: form.reviewDate,
          newDamageFound: form.newDamageFound, damageDescription: form.damageDescription,
          conclusion: form.conclusion, linkedEnvironmentIds: envIds,
        }),
      });
      onDone();
    } catch (e: any) { setErr(e.message); }
  };

  return (
    <Modal title="登记修复复查（关联计划、审批与环境记录）" onClose={onClose} width={720}>
      <ErrorNote message={err} />
      {plans.length === 0 && <div className="toast-err">没有已批准的计划可复查</div>}
      <div className="grid grid-2">
        <div className="field">
          <label>复查计划（已批准）*</label>
          <select value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.title}（v{p.version}）</option>)}
          </select>
        </div>
        <div className="field"><label>复查日期</label><input type="date" value={form.reviewDate} onChange={(e) => setForm({ ...form, reviewDate: e.target.value })} /></div>
      </div>
      <div className="field">
        <label>修复后是否出现新损伤</label>
        <select value={form.newDamageFound ? '1' : '0'} onChange={(e) => setForm({ ...form, newDamageFound: e.target.value === '1' })}>
          <option value="0">未发现新损伤</option>
          <option value="1">发现新损伤</option>
        </select>
      </div>
      {form.newDamageFound && (
        <div className="field"><label>新损伤描述</label><textarea value={form.damageDescription} onChange={(e) => setForm({ ...form, damageDescription: e.target.value })} /></div>
      )}
      <div className="field"><label>复查结论 *</label><textarea value={form.conclusion} onChange={(e) => setForm({ ...form, conclusion: e.target.value })} placeholder="修复效果、环境评估、后续观察建议…" /></div>
      <div className="field">
        <label>关联环境观测记录（证据链）</label>
        <div style={{ maxHeight: 140, overflowY: 'auto' }}>
          {envs.map((e) => (
            <label key={e.id} className="small" style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '2px 0' }}>
              <input type="checkbox" checked={envIds.includes(e.id)} onChange={() => setEnvIds(envIds.includes(e.id) ? envIds.filter((x) => x !== e.id) : [...envIds, e.id])} />
              {fmtDateTime(e.observedAt)} · {e.temperature}℃ / {e.humidity}%RH
            </label>
          ))}
        </div>
        <div className="hint">该计划的各轮审批记录将自动关联。</div>
      </div>
      <div className="modal-actions"><Btn onClick={onClose}>取消</Btn><Btn variant="primary" onClick={submit} disabled={!planId || !form.conclusion}>登记复查</Btn></div>
    </Modal>
  );
}
