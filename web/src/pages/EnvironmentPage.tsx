import { useEffect, useState } from 'react';
import { api, Collection, EnvironmentObservation, fmtDateTime } from '../api';
import { Btn, Card, Empty, ErrorNote, Modal } from '../components/ui';

export default function EnvironmentPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [observations, setObservations] = useState<EnvironmentObservation[]>([]);
  const [collectionId, setCollectionId] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [err, setErr] = useState('');

  const load = async (cid = collectionId) => {
    const data = await api<EnvironmentObservation[]>(`/environment?${cid ? `collectionId=${cid}` : ''}`);
    setObservations(data);
  };

  useEffect(() => {
    api<Collection[]>('/collections').then((c) => {
      setCollections(c);
      if (c[0]) { setCollectionId(c[0].id); load(c[0].id); }
    });
  }, []);

  return (
    <div>
      <ErrorNote message={err} />
      <div className="filter-bar">
        <select value={collectionId} onChange={(e) => { setCollectionId(e.target.value); load(e.target.value); }}>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <span className="muted">共 {observations.length} 条观测</span>
        <div style={{ flex: 1 }} />
        <Btn variant="primary" onClick={() => setShowCreate(true)}>＋ 登记观测</Btn>
      </div>

      <Card title="温湿度趋势">
        {observations.length < 2 ? <Empty text="观测数据不足，至少需要 2 条" /> : <EnvChart data={observations} />}
      </Card>

      <Card title="观测明细">
        {observations.length === 0 && <Empty text="暂无观测数据" />}
        <table className="tbl">
          <thead><tr><th>时间</th><th>温度(℃)</th><th>湿度(%RH)</th><th>光照(lux)</th><th>备注</th><th>观测人</th></tr></thead>
          <tbody>
            {[...observations].reverse().map((e) => (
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

      {showCreate && (
        <ObservationModal
          collectionId={collectionId}
          onClose={() => setShowCreate(false)}
          onDone={() => { setShowCreate(false); load(); }}
        />
      )}
    </div>
  );
}

/* 内联 SVG 双线图：温度（红）与湿度（蓝），双纵轴归一化 */
function EnvChart({ data }: { data: EnvironmentObservation[] }) {
  const W = 760, H = 260, PAD_L = 44, PAD_R = 44, PAD_T = 18, PAD_B = 30;
  const iw = W - PAD_L - PAD_R, ih = H - PAD_T - PAD_B;
  const n = data.length;
  const x = (i: number) => PAD_L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const tempMin = 15, tempMax = 25;
  const humMin = 40, humMax = 70;
  const yT = (v: number) => PAD_T + ih - ((v - tempMin) / (tempMax - tempMin)) * ih;
  const yH = (v: number) => PAD_T + ih - ((v - humMin) / (humMax - humMin)) * ih;
  const line = (fn: (v: number) => number, key: 'temperature' | 'humidity') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${fn(d[key]).toFixed(1)}`).join(' ');

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img">
        {/* 网格 */}
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <g key={g}>
            <line x1={PAD_L} x2={W - PAD_R} y1={PAD_T + g * ih} y2={PAD_T + g * ih} stroke="#e8e2d6" strokeWidth="1" />
            <text x={PAD_L - 8} y={PAD_T + g * ih + 4} textAnchor="end" fontSize="11" fill="#9a8f7c">{(tempMax - g * (tempMax - tempMin)).toFixed(0)}℃</text>
            <text x={W - PAD_R + 8} y={PAD_T + g * ih + 4} fontSize="11" fill="#9a8f7c">{(humMax - g * (humMax - humMin)).toFixed(0)}%</text>
          </g>
        ))}
        {/* 湿度区域 */}
        <polygon
          points={`${PAD_L},${PAD_T + ih} ${data.map((d, i) => `${x(i)},${yH(d.humidity)}`).join(' ')} ${x(n - 1)},${PAD_T + ih}`}
          fill="rgba(47,109,179,0.08)"
        />
        <path d={line(yT, 'temperature')} fill="none" stroke="#c04438" strokeWidth="2" />
        <path d={line(yH, 'humidity')} fill="none" stroke="#2f6db3" strokeWidth="2" />
        {data.map((d, i) => (
          <g key={d.id}>
            <circle cx={x(i)} cy={yT(d.temperature)} r="3" fill="#c04438" />
            <circle cx={x(i)} cy={yH(d.humidity)} r="3" fill="#2f6db3" />
          </g>
        ))}
        {/* X 轴日期 */}
        {[0, Math.floor((n - 1) / 2), n - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#9a8f7c">
            {fmtDateTime(data[i].observedAt).slice(0, 10)}
          </text>
        ))}
      </svg>
      <div className="small muted" style={{ display: 'flex', gap: 18, justifyContent: 'center', marginTop: 4 }}>
        <span>● <span style={{ color: '#c04438' }}>温度 ℃</span></span>
        <span>● <span style={{ color: '#2f6db3' }}>相对湿度 %RH</span></span>
      </div>
    </div>
  );
}

function ObservationModal({ collectionId, onClose, onDone }: { collectionId: string; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    observedAt: new Date().toISOString().slice(0, 16),
    temperature: 20, humidity: 50, lightLevel: 150, notes: '',
  });
  const [err, setErr] = useState('');
  const submit = async () => {
    try {
      await api('/environment', {
        method: 'POST',
        body: JSON.stringify({
          collectionId,
          observedAt: new Date(form.observedAt).toISOString(),
          temperature: Number(form.temperature),
          humidity: Number(form.humidity),
          lightLevel: form.lightLevel ? Number(form.lightLevel) : null,
          notes: form.notes,
        }),
      });
      onDone();
    } catch (e: any) { setErr(e.message); }
  };
  return (
    <Modal title="登记环境观测" onClose={onClose}>
      <ErrorNote message={err} />
      <div className="grid grid-3">
        <div className="field"><label>温度 (℃)</label><input type="number" step="0.1" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })} /></div>
        <div className="field"><label>湿度 (%RH)</label><input type="number" step="0.1" value={form.humidity} onChange={(e) => setForm({ ...form, humidity: Number(e.target.value) })} /></div>
        <div className="field"><label>光照 (lux)</label><input type="number" value={form.lightLevel} onChange={(e) => setForm({ ...form, lightLevel: Number(e.target.value) })} /></div>
      </div>
      <div className="field"><label>观测时间</label><input type="datetime-local" value={form.observedAt} onChange={(e) => setForm({ ...form, observedAt: e.target.value })} /></div>
      <div className="field"><label>备注</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      <div className="modal-actions"><Btn onClick={onClose}>取消</Btn><Btn variant="primary" onClick={submit}>登记</Btn></div>
    </Modal>
  );
}
