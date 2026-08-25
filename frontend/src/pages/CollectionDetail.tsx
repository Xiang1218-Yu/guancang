import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { LABELS } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, fmtDate, fmtDay } from '../components';
import type {
  Collection, InspectionImage, Assessment, RestorationPlan,
  EnvironmentObservation, OperationLog,
} from '../types';

export default function CollectionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [c, setC] = useState<Collection | null>(null);
  const [images, setImages] = useState<InspectionImage[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [obs, setObs] = useState<EnvironmentObservation[]>([]);
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState('before');
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = () => {
    api.get(`/collections/${id}`).then((r) => setC(r.data));
    api.get(`/collections/${id}/images`).then((r) => setImages(r.data));
    api.get(`/collections/${id}/assessments`).then((r) => setAssessments(r.data));
    api.get(`/plans?collectionId=${id}`).then((r) => setPlans(r.data));
    api.get(`/environment/observations?collectionId=${id}`).then((r) => setObs(r.data));
    api.get(`/materials/operation-logs?collectionId=${id}`).then((r) => setLogs(r.data));
  };
  useEffect(() => { load(); }, [id]);

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    fd.append('caption', caption);
    try {
      await api.post(`/collections/${id}/images`, fd);
      setCaption('');
      if (fileRef.current) fileRef.current.value = '';
      load();
    } finally {
      setUploading(false);
    }
  };

  if (!c) return <div className="empty">加载中…</div>;
  const canUpload = user?.role === 'restorer' || user?.role === 'manager' || user?.role === 'admin';

  return (
    <div>
      <div className="page-head spread">
        <div>
          <h2>{c.name}</h2>
          <p><code>{c.accessionNumber}</code> · <Badge kind="collectionStatus" value={c.status} /></p>
        </div>
        <Link to={`/evidence?collectionId=${c.id}`} className="btn">查看完整证据链 →</Link>
      </div>

      <div className="grid c2">
        <div className="card">
          <h3>档案信息</h3>
          <table>
            <tbody>
              <tr><td className="muted">类别</td><td>{c.category || '-'}</td></tr>
              <tr><td className="muted">年代</td><td>{c.era || '-'}</td></tr>
              <tr><td className="muted">材质</td><td>{c.material || '-'}</td></tr>
              <tr><td className="muted">尺寸</td><td>{c.dimensions || '-'}</td></tr>
              <tr><td className="muted">存放位置</td><td>{c.location || '-'}</td></tr>
              <tr><td className="muted">建档人</td><td>{c.createdBy || '-'}</td></tr>
              <tr><td className="muted">建档时间</td><td>{fmtDate(c.createdAt)}</td></tr>
            </tbody>
          </table>
          {c.description && <p className="mt small">{c.description}</p>}
        </div>

        <div className="card">
          <h3>关联快捷入口</h3>
          <div className="row">
            <Link className="btn ghost sm" to={`/assessment?collectionId=${c.id}`}>状况评估 ({assessments.length})</Link>
            <Link className="btn ghost sm" to={`/plans?collectionId=${c.id}`}>修复计划 ({plans.length})</Link>
            <Link className="btn ghost sm" to={`/environment?collectionId=${c.id}`}>环境观测 ({obs.length})</Link>
            <Link className="btn ghost sm" to={`/materials`}>材料追溯</Link>
          </div>
          <div className="divider" />
          <div className="section-title">修复计划</div>
          {plans.length === 0 ? <Empty text="暂无修复计划" /> : plans.map((p) => (
            <div key={p.id} className="spread" style={{ padding: '6px 0' }}>
              <Link to={`/plans?planId=${p.id}`}>{p.title} <span className="muted small">v{p.version}</span></Link>
              <Badge kind="planStatus" value={p.status} />
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>检查影像</h3>
        {canUpload && (
          <div className="row mb" style={{ padding: '10px', background: '#faf8f3', borderRadius: 8 }}>
            <input ref={fileRef} type="file" accept="image/*" style={{ width: 'auto' }} />
            <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: 130 }}>
              {Object.entries(LABELS.imageKind).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input placeholder="影像说明" value={caption} onChange={(e) => setCaption(e.target.value)} style={{ flex: 1 }} />
            <button className="btn sm" onClick={upload} disabled={uploading}>{uploading ? '上传中…' : '上传影像'}</button>
          </div>
        )}
        {images.length === 0 ? <Empty text="暂无检查影像" /> : (
          <div className="img-grid">
            {images.map((im) => (
              <div key={im.id} className="img-card">
                <img src={im.url} alt={im.fileName} />
                <div className="cap">
                  <Badge kind="imageKind" value={im.kind} />
                  <div className="muted" style={{ marginTop: 4 }}>{im.caption || im.fileName}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h3>操作日志</h3>
        {logs.length === 0 ? <Empty text="暂无操作日志" /> : (
          <table>
            <thead><tr><th>时间</th><th>操作</th><th>详情</th><th>操作人</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="small muted">{fmtDate(l.performedAt)}</td>
                  <td style={{ fontWeight: 600 }}>{l.action}</td>
                  <td className="small">{l.detail}</td>
                  <td>{l.performedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
