import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Modal, fmtDate } from '../components';
import type { Collection, EnvironmentObservation } from '../types';

export default function Environment() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [cid, setCid] = useState(sp.get('collectionId') || '');
  const [list, setList] = useState<EnvironmentObservation[]>([]);
  const [ranges, setRanges] = useState<any>(null);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState<any>({ observedAt: new Date().toISOString().slice(0, 16) });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/collections').then((r) => { setCollections(r.data); if (!cid && r.data.length) setCid(r.data[0].id); });
    api.get('/environment/safe-ranges').then((r) => setRanges(r.data));
  }, []);

  const load = () => { if (cid) api.get(`/environment/observations?collectionId=${cid}`).then((r) => setList(r.data)); };
  useEffect(() => { load(); }, [cid]);

  const canRecord = user?.role === 'restorer' || user?.role === 'manager' || user?.role === 'admin';

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    try {
      const payload: any = { collectionId: cid, location: form.location, note: form.note, observedAt: new Date(form.observedAt).toISOString() };
      ['temperature', 'humidity', 'illuminance', 'uv'].forEach((k) => { if (form[k] !== undefined && form[k] !== '') payload[k] = Number(form[k]); });
      await api.post('/environment/observations', payload);
      setShow(false);
      setForm({ observedAt: new Date().toISOString().slice(0, 16) });
      load();
    } catch (e: any) { setMsg(e.response?.data?.message || '保存失败'); }
  };

  return (
    <div>
      <div className="page-head spread">
        <div>
          <h2>环境观测</h2>
          <p>记录温湿度、光照等环境数据，自动标记超标情况</p>
        </div>
        {canRecord && <button className="btn" onClick={() => setShow(true)} disabled={!cid}>+ 登记观测</button>}
      </div>

      <div className="card">
        <label className="field" style={{ maxWidth: 400 }}>
          <span>选择藏品</span>
          <select value={cid} onChange={(e) => setCid(e.target.value)}>
            {collections.map((c) => <option key={c.id} value={c.id}>{c.accessionNumber} · {c.name}</option>)}
          </select>
        </label>
        {ranges && (
          <div className="small muted">
            安全阈值：温度 {ranges.temperature.min}–{ranges.temperature.max}℃ · 湿度 {ranges.humidity.min}–{ranges.humidity.max}% · 光照 ≤{ranges.illuminance.max}lux · 紫外 ≤{ranges.uv.max}µW/lm
          </div>
        )}
      </div>

      <div className="card">
        <h3>观测记录</h3>
        {list.length === 0 ? <Empty text="暂无环境观测记录" /> : (
          <table>
            <thead><tr><th>时间</th><th>地点</th><th>温度</th><th>湿度</th><th>光照</th><th>紫外</th><th>状态</th><th>记录人</th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} style={o.outOfRange ? { background: '#fdf3f0' } : undefined}>
                  <td className="small muted">{fmtDate(o.observedAt)}</td>
                  <td>{o.location || '-'}</td>
                  <td>{o.temperature ?? '-'}℃</td>
                  <td>{o.humidity ?? '-'}%</td>
                  <td>{o.illuminance ?? '-'}lux</td>
                  <td>{o.uv ?? '-'}</td>
                  <td>{o.outOfRange ? <Badge kind="risk" value="high" /> : <span className="badge green">正常</span>}</td>
                  <td>{o.observedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {show && (
        <Modal title="登记环境观测" onClose={() => setShow(false)}>
          <form onSubmit={save}>
            <div className="grid c2">
              <label className="field"><span>观测地点</span><input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="展厅/库房/修复室" /></label>
              <label className="field"><span>观测时间 *</span><input type="datetime-local" required value={form.observedAt} onChange={(e) => setForm({ ...form, observedAt: e.target.value })} /></label>
              <label className="field"><span>温度 (℃)</span><input type="number" step="0.1" value={form.temperature ?? ''} onChange={(e) => setForm({ ...form, temperature: e.target.value })} /></label>
              <label className="field"><span>相对湿度 (%)</span><input type="number" step="0.1" value={form.humidity ?? ''} onChange={(e) => setForm({ ...form, humidity: e.target.value })} /></label>
              <label className="field"><span>光照 (lux)</span><input type="number" step="1" value={form.illuminance ?? ''} onChange={(e) => setForm({ ...form, illuminance: e.target.value })} /></label>
              <label className="field"><span>紫外 (µW/lm)</span><input type="number" step="1" value={form.uv ?? ''} onChange={(e) => setForm({ ...form, uv: e.target.value })} /></label>
            </div>
            <label className="field"><span>备注</span><textarea value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
            {msg && <div className="err">{msg}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn">保存</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
