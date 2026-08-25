import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../auth';
import { Empty, Modal, fmtDay, fmtDate } from '../components';
import type { MaterialBatch, OperationLog, Collection, RestorationPlan } from '../types';

export default function Materials() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'batches' | 'logs'>('batches');
  const [materials, setMaterials] = useState<MaterialBatch[]>([]);
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [showMat, setShowMat] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [trace, setTrace] = useState<{ material: MaterialBatch; usages: OperationLog[] } | null>(null);
  const [matForm, setMatForm] = useState<any>({ quantity: 0 });
  const [logForm, setLogForm] = useState<any>({ materialBatchIds: [], performedAt: new Date().toISOString().slice(0, 16) });
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get('/materials').then((r) => setMaterials(r.data));
    api.get('/materials/operation-logs').then((r) => setLogs(r.data));
    api.get('/collections').then((r) => setCollections(r.data));
  };
  useEffect(() => { load(); }, []);

  const canManage = user?.role === 'restorer' || user?.role === 'manager' || user?.role === 'admin';
  const canLog = user?.role === 'restorer' || user?.role === 'admin';

  const saveMat = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    try { await api.post('/materials', matForm); setShowMat(false); setMatForm({ quantity: 0 }); load(); }
    catch (e: any) { setMsg(e.response?.data?.message || '保存失败'); }
  };

  const openLog = () => {
    setLogForm({ materialBatchIds: [], performedAt: new Date().toISOString().slice(0, 16) });
    setShowLog(true);
    setMsg('');
  };
  const onSelectCollection = (id: string) => {
    setLogForm((f: any) => ({ ...f, collectionId: id, planId: '' }));
    if (id) api.get(`/plans?collectionId=${id}`).then((r) => setPlans(r.data));
  };
  const saveLog = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    try {
      await api.post('/materials/operation-logs', {
        ...logForm,
        performedAt: new Date(logForm.performedAt).toISOString(),
      });
      setShowLog(false);
      load();
    } catch (e: any) { setMsg(e.response?.data?.message || '保存失败'); }
  };

  const openTrace = (id: string) => api.get(`/materials/${id}/trace`).then((r) => setTrace(r.data));

  const toggleBatch = (id: string) => {
    const ids = logForm.materialBatchIds.includes(id)
      ? logForm.materialBatchIds.filter((x: string) => x !== id)
      : [...logForm.materialBatchIds, id];
    setLogForm({ ...logForm, materialBatchIds: ids });
  };

  return (
    <div>
      <div className="page-head spread">
        <div>
          <h2>材料追溯</h2>
          <p>登记材料批次与操作日志，追溯"用了什么材料"</p>
        </div>
        <div className="row">
          {canManage && tab === 'batches' && <button className="btn" onClick={() => setShowMat(true)}>+ 登记材料批次</button>}
          {canLog && tab === 'logs' && <button className="btn" onClick={openLog}>+ 登记操作日志</button>}
        </div>
      </div>

      <div className="row mb">
        <button className={`btn ${tab === 'batches' ? '' : 'ghost'} sm`} onClick={() => setTab('batches')}>材料批次</button>
        <button className={`btn ${tab === 'logs' ? '' : 'ghost'} sm`} onClick={() => setTab('logs')}>操作日志</button>
      </div>

      {tab === 'batches' && (
        <div className="card">
          {materials.length === 0 ? <Empty text="暂无材料批次" /> : (
            <table>
              <thead><tr><th>批次号</th><th>名称</th><th>类别</th><th>供应商</th><th>规格</th><th>有效期</th><th>库存</th><th></th></tr></thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td><code>{m.batchNumber}</code></td>
                    <td style={{ fontWeight: 600 }}>{m.name}</td>
                    <td>{m.category || '-'}</td>
                    <td>{m.supplier || '-'}</td>
                    <td className="small">{m.specification || '-'}</td>
                    <td className="small">{fmtDay(m.expiryDate)}</td>
                    <td>{m.quantity} {m.unit}</td>
                    <td><button className="btn ghost sm" onClick={() => openTrace(m.id)}>追溯</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="card">
          {logs.length === 0 ? <Empty text="暂无操作日志" /> : (
            <table>
              <thead><tr><th>时间</th><th>操作</th><th>详情</th><th>使用材料</th><th>操作人</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="small muted">{fmtDate(l.performedAt)}</td>
                    <td style={{ fontWeight: 600 }}>{l.action}</td>
                    <td className="small">{l.detail || '-'}</td>
                    <td>
                      {(l.materialBatchIds || []).length === 0 ? '-' : (
                        <div className="tag-list">
                          {l.materialBatchIds.map((bid) => {
                            const m = materials.find((x) => x.id === bid);
                            return <span key={bid} className="chip">{m?.name || bid.slice(0, 6)}</span>;
                          })}
                        </div>
                      )}
                    </td>
                    <td>{l.performedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {showMat && (
        <Modal title="登记材料批次" onClose={() => setShowMat(false)}>
          <form onSubmit={saveMat}>
            <div className="grid c2">
              <label className="field"><span>批次号 *</span><input required value={matForm.batchNumber || ''} onChange={(e) => setMatForm({ ...matForm, batchNumber: e.target.value })} /></label>
              <label className="field"><span>名称 *</span><input required value={matForm.name || ''} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} /></label>
              <label className="field"><span>类别</span><input value={matForm.category || ''} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })} /></label>
              <label className="field"><span>供应商</span><input value={matForm.supplier || ''} onChange={(e) => setMatForm({ ...matForm, supplier: e.target.value })} /></label>
              <label className="field"><span>生产日期</span><input type="date" value={matForm.productionDate || ''} onChange={(e) => setMatForm({ ...matForm, productionDate: e.target.value })} /></label>
              <label className="field"><span>有效期</span><input type="date" value={matForm.expiryDate || ''} onChange={(e) => setMatForm({ ...matForm, expiryDate: e.target.value })} /></label>
              <label className="field"><span>库存数量</span><input type="number" value={matForm.quantity} onChange={(e) => setMatForm({ ...matForm, quantity: Number(e.target.value) })} /></label>
              <label className="field"><span>单位</span><input value={matForm.unit || ''} onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })} placeholder="ml / g" /></label>
            </div>
            <label className="field"><span>规格/成分</span><textarea value={matForm.specification || ''} onChange={(e) => setMatForm({ ...matForm, specification: e.target.value })} /></label>
            {msg && <div className="err">{msg}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn">保存</button></div>
          </form>
        </Modal>
      )}

      {showLog && (
        <Modal title="登记操作日志" onClose={() => setShowLog(false)} wide>
          <form onSubmit={saveLog}>
            <div className="grid c2">
              <label className="field"><span>藏品 *</span>
                <select required value={logForm.collectionId || ''} onChange={(e) => onSelectCollection(e.target.value)}>
                  <option value="">请选择</option>
                  {collections.map((c) => <option key={c.id} value={c.id}>{c.accessionNumber} · {c.name}</option>)}
                </select>
              </label>
              <label className="field"><span>关联计划</span>
                <select value={logForm.planId || ''} onChange={(e) => setLogForm({ ...logForm, planId: e.target.value })}>
                  <option value="">（不关联）</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </label>
            </div>
            <div className="grid c2">
              <label className="field"><span>操作名称 *</span><input required value={logForm.action || ''} onChange={(e) => setLogForm({ ...logForm, action: e.target.value })} /></label>
              <label className="field"><span>操作时间 *</span><input type="datetime-local" required value={logForm.performedAt} onChange={(e) => setLogForm({ ...logForm, performedAt: e.target.value })} /></label>
            </div>
            <label className="field"><span>详情</span><textarea value={logForm.detail || ''} onChange={(e) => setLogForm({ ...logForm, detail: e.target.value })} /></label>
            <div className="section-title">使用的材料批次</div>
            <div className="tag-list mb">
              {materials.map((m) => (
                <label key={m.id} className="chip" style={{ cursor: 'pointer', background: logForm.materialBatchIds.includes(m.id) ? 'var(--brand)' : undefined, color: logForm.materialBatchIds.includes(m.id) ? '#fff' : undefined }}>
                  <input type="checkbox" style={{ width: 'auto', marginRight: 4 }} checked={logForm.materialBatchIds.includes(m.id)} onChange={() => toggleBatch(m.id)} />
                  {m.name}
                </label>
              ))}
            </div>
            {msg && <div className="err">{msg}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn">保存</button></div>
          </form>
        </Modal>
      )}

      {trace && (
        <Modal title={`材料追溯 · ${trace.material.name}`} onClose={() => setTrace(null)} wide>
          <div className="small muted">批次号 {trace.material.batchNumber} · {trace.material.supplier}</div>
          <div className="section-title mt">被以下操作使用（{trace.usages.length} 次）</div>
          {trace.usages.length === 0 ? <Empty text="该批次尚未被任何操作使用" /> : (
            <table>
              <thead><tr><th>时间</th><th>操作</th><th>用量</th><th>操作人</th></tr></thead>
              <tbody>
                {trace.usages.map((u) => {
                  const usage = (u.materialUsage || []).find((x) => x.batchId === trace.material.id);
                  return (
                    <tr key={u.id}>
                      <td className="small muted">{fmtDate(u.performedAt)}</td>
                      <td>{u.action}</td>
                      <td>{usage ? `${usage.quantity} ${usage.unit}` : '-'}</td>
                      <td>{u.performedBy}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Modal>
      )}
    </div>
  );
}
