import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, apiUpload, Collection } from '../api';
import { Btn, Card, ErrorNote, Modal, OkNote } from '../components/ui';
import { useAuth } from '../auth';

export default function CollectionsPage() {
  const { user } = useAuth();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [form, setForm] = useState({ accessionNo: '', name: '', category: '陶瓷', period: '', dimensions: '', location: '', description: '' });

  const load = () => api<Collection[]>('/collections').then(setCollections);
  useEffect(() => {
    load().catch(() => {});
  }, []);

  const canEdit = user?.role === 'RESTORER' || user?.role === 'MANAGER';

  const submit = async () => {
    setErr('');
    try {
      await api('/collections', { method: 'POST', body: JSON.stringify(form) });
      setShowCreate(false);
      setOk('藏品档案已建立');
      setForm({ accessionNo: '', name: '', category: '陶瓷', period: '', dimensions: '', location: '', description: '' });
      load();
      setTimeout(() => setOk(''), 3000);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div>
      <ErrorNote message={err} />
      <OkNote message={ok} />
      <div className="filter-bar">
        <span className="muted">共 {collections.length} 件藏品</span>
        <div style={{ flex: 1 }} />
        {canEdit && <Btn variant="primary" onClick={() => setShowCreate(true)}>＋ 建立藏品档案</Btn>}
      </div>

      <div className="grid grid-3">
        {collections.map((c) => (
          <Link to={`/collections/${c.id}`} key={c.id} className="card collection-card" style={{ color: 'inherit' }}>
            <div className="acc">{c.accessionNo} · {c.category}</div>
            <div className="cname">{c.name}</div>
            <div className="muted small">{c.period} · {c.location || '存放位置未登记'}</div>
            <div className="small" style={{ marginTop: 8, color: '#6e532c' }}>{c.conditionSummary || '暂无状况摘要'}</div>
          </Link>
        ))}
      </div>

      {showCreate && (
        <Modal title="建立藏品档案" onClose={() => setShowCreate(false)}>
          <div className="grid grid-2">
            <div className="field">
              <label>馆藏编号 *</label>
              <input value={form.accessionNo} onChange={(e) => setForm({ ...form, accessionNo: e.target.value })} placeholder="如 GC-CI-0099" />
            </div>
            <div className="field">
              <label>藏品名称 *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label>类别</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['陶瓷', '书画', '金属器', '纺织品', '漆器', '玉石器', '木器', '其他'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>年代</label>
              <input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} placeholder="如 明·宣德" />
            </div>
            <div className="field">
              <label>尺寸</label>
              <input value={form.dimensions} onChange={(e) => setForm({ ...form, dimensions: e.target.value })} />
            </div>
            <div className="field">
              <label>存放位置</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label>描述</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="modal-actions">
            <Btn onClick={() => setShowCreate(false)}>取消</Btn>
            <Btn variant="primary" onClick={submit} disabled={!form.accessionNo || !form.name}>
              保存档案
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
