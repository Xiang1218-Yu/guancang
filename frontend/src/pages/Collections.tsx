import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Modal, fmtDay } from '../components';
import type { Collection } from '../types';

export default function Collections() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [list, setList] = useState<Collection[]>([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState<any>({});
  const [err, setErr] = useState('');

  const load = () => api.get('/collections').then((r) => setList(r.data));
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/collections', form);
      setShow(false);
      setForm({});
      load();
    } catch (e: any) {
      setErr(e.response?.data?.message || '创建失败');
    }
  };

  const canCreate = user?.role === 'manager' || user?.role === 'admin';

  return (
    <div>
      <div className="page-head spread">
        <div>
          <h2>藏品档案</h2>
          <p>建立与管理藏品基础档案，作为证据链的起点</p>
        </div>
        {canCreate && <button className="btn" onClick={() => setShow(true)}>+ 建立藏品档案</button>}
      </div>

      <div className="card">
        {list.length === 0 ? (
          <Empty text="暂无藏品，请先建立档案" />
        ) : (
          <table>
            <thead>
              <tr>
                <th>藏品编号</th><th>名称</th><th>类别</th><th>年代</th><th>存放位置</th><th>状态</th><th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/collections/${c.id}`)}>
                  <td><code>{c.accessionNumber}</code></td>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td>{c.category || '-'}</td>
                  <td>{c.era || '-'}</td>
                  <td>{c.location || '-'}</td>
                  <td><Badge kind="collectionStatus" value={c.status} /></td>
                  <td>查看 →</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {show && (
        <Modal title="建立藏品档案" onClose={() => setShow(false)}>
          <form onSubmit={create}>
            <div className="grid c2">
              <label className="field"><span>藏品编号 *</span>
                <input required value={form.accessionNumber || ''} onChange={(e) => setForm({ ...form, accessionNumber: e.target.value })} placeholder="如 GC-SH-000128" />
              </label>
              <label className="field"><span>名称 *</span>
                <input required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="field"><span>类别</span>
                <input value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="书画/陶瓷/青铜" />
              </label>
              <label className="field"><span>年代</span>
                <input value={form.era || ''} onChange={(e) => setForm({ ...form, era: e.target.value })} />
              </label>
              <label className="field"><span>材质</span>
                <input value={form.material || ''} onChange={(e) => setForm({ ...form, material: e.target.value })} />
              </label>
              <label className="field"><span>尺寸</span>
                <input value={form.dimensions || ''} onChange={(e) => setForm({ ...form, dimensions: e.target.value })} />
              </label>
              <label className="field"><span>存放位置</span>
                <input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </label>
            </div>
            <label className="field"><span>描述</span>
              <textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            {err && <div className="err">{err}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn ghost" onClick={() => setShow(false)}>取消</button>
              <button className="btn">保存</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
