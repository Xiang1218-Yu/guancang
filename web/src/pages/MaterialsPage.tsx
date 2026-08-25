import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Collection, fmtDate, fmtDateTime, MaterialBatch, OperationLog, ROLE_LABEL } from '../api';
import { Btn, Card, Empty, ErrorNote, Modal, todayStr } from '../components/ui';
import { useAuth } from '../auth';

export default function MaterialsPage() {
  const { user } = useAuth();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [batches, setBatches] = useState<MaterialBatch[]>([]);
  const [operations, setOperations] = useState<OperationLog[]>([]);
  const [collectionId, setCollectionId] = useState('');
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [err, setErr] = useState('');

  const load = async (cid = collectionId, q = query) => {
    const qs = new URLSearchParams();
    if (cid) qs.set('collectionId', cid);
    if (q) qs.set('query', q);
    const [b, o] = await Promise.all([
      api<MaterialBatch[]>(`/materials?${qs.toString()}`),
      api<OperationLog[]>(`/operations?${cid ? `collectionId=${cid}` : ''}`),
    ]);
    setBatches(b);
    setOperations(o);
  };

  useEffect(() => {
    api<Collection[]>('/collections').then((c) => {
      setCollections(c);
      load();
    });
  }, []);

  return (
    <div>
      <ErrorNote message={err} />
      <div className="filter-bar">
        <select value={collectionId} onChange={(e) => { setCollectionId(e.target.value); load(e.target.value); }}>
          <option value="">全部藏品</option>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input placeholder="搜索材料名 / 批号 / 厂商" value={query} onChange={(e) => { setQuery(e.target.value); load(collectionId, e.target.value); }} style={{ minWidth: 240 }} />
        <div style={{ flex: 1 }} />
        {(user?.role === 'RESTORER' || user?.role === 'MANAGER') && (
          <Btn variant="primary" onClick={() => setShowCreate(true)}>＋ 登记材料批次</Btn>
        )}
      </div>

      <Card title={`材料批次（${batches.length}）— 追溯到具体修复操作`}>
        {batches.length === 0 && <Empty text="暂无材料批次" />}
        <table className="tbl">
          <thead><tr><th>材料 / 规格</th><th>批号</th><th>厂商</th><th>数量</th><th>入/用日期</th><th>使用追溯</th><th>安全信息</th></tr></thead>
          <tbody>
            {batches.map((m) => (
              <tr key={m.id}>
                <td>
                  <b>{m.name}</b>
                  <div className="muted small">{m.specification} · <Link to={`/collections/${m.collection?.id}`}>{m.collection?.name}</Link></div>
                </td>
                <td>{m.batchNo}</td>
                <td>{m.manufacturer || '—'}</td>
                <td>{m.quantity} {m.unit}</td>
                <td className="small">{fmtDate(m.receivedDate)} / {fmtDate(m.usedDate)}</td>
                <td className="small">
                  {m.usages?.length ? (
                    m.usages.map((u) => (
                      <div key={u.id}>· {u.title}
                        <span className="muted">（{fmtDate(u.operatedAt)} {u.operatorName}{u.phaseName ? ` · ${u.phaseName}` : ''}）</span>
                      </div>
                    ))
                  ) : <span className="muted">未使用</span>}
                </td>
                <td className="small">{m.safetyNote || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title={`修复操作日志（${operations.length}）`}>
        {operations.length === 0 && <Empty text="暂无操作日志" />}
        <ul className="timeline">
          {operations.map((o) => (
            <li key={o.id}>
              <b>{o.title}</b>
              {o.plan && <Link className="small" to={`/plans/${o.planId}`} style={{ marginLeft: 8 }}>关联计划 →</Link>}
              <div className="small">{o.description}</div>
              {o.materials && o.materials.length > 0 && (
                <div className="small" style={{ color: '#6e532c' }}>
                  使用材料：{o.materials.map((mm) => `${mm.name}（批号 ${mm.batchNo}）`).join('、')}
                </div>
              )}
              <div className="tl-time">{fmtDateTime(o.operatedAt)} · {o.operator?.name}（{o.operator ? ROLE_LABEL[o.operator.role] : ''}）</div>
            </li>
          ))}
        </ul>
      </Card>

      {showCreate && (
        <MaterialCreateModal
          collections={collections}
          defaultCollection={collectionId}
          onClose={() => setShowCreate(false)}
          onDone={() => { setShowCreate(false); load(); }}
        />
      )}
    </div>
  );
}

function MaterialCreateModal({ collections, defaultCollection, onClose, onDone }: {
  collections: Collection[]; defaultCollection: string; onClose: () => void; onDone: () => void;
}) {
  const [form, setForm] = useState({
    collectionId: defaultCollection || collections[0]?.id || '',
    name: '', batchNo: '', manufacturer: '', specification: '',
    quantity: 1, unit: '件', receivedDate: todayStr(), usedDate: '', safetyNote: '', notes: '',
  });
  const [err, setErr] = useState('');
  const submit = async () => {
    try {
      await api('/materials', { method: 'POST', body: JSON.stringify(form) });
      onDone();
    } catch (e: any) { setErr(e.message); }
  };
  return (
    <Modal title="登记材料批次" onClose={onClose}>
      <ErrorNote message={err} />
      <div className="field">
        <label>用于藏品 *</label>
        <select value={form.collectionId} onChange={(e) => setForm({ ...form, collectionId: e.target.value })}>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.name}（{c.accessionNo}）</option>)}
        </select>
      </div>
      <div className="grid grid-2">
        <div className="field"><label>材料名称 *</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="field"><label>批号 *</label><input value={form.batchNo} onChange={(e) => setForm({ ...form, batchNo: e.target.value })} /></div>
        <div className="field"><label>厂商</label><input value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} /></div>
        <div className="field"><label>规格</label><input value={form.specification} onChange={(e) => setForm({ ...form, specification: e.target.value })} /></div>
        <div className="field"><label>数量</label><input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></div>
        <div className="field"><label>单位</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
      </div>
      <div className="field"><label>安全信息 / 配伍禁忌</label><textarea value={form.safetyNote} onChange={(e) => setForm({ ...form, safetyNote: e.target.value })} /></div>
      <div className="modal-actions"><Btn onClick={onClose}>取消</Btn><Btn variant="primary" onClick={submit} disabled={!form.name || !form.batchNo}>登记</Btn></div>
    </Modal>
  );
}
