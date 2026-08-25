import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Collection, EvidenceExport, fmtDateTime, getUserId, RestorationPlan } from '../api';
import { Btn, Card, Empty, ErrorNote, OkNote, StatusBadge } from '../components/ui';

async function downloadExport(id: string, format: 'json' | 'md') {
  const base: string = (import.meta as any).env?.VITE_API_BASE_URL || '/api';
  const res = await fetch(`${base}/evidence/${id}/download?format=${format}`, {
    headers: { 'x-user-id': getUserId() },
  });
  if (!res.ok) {
    alert('下载失败');
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = format === 'md' ? `修复证据包-${id.slice(0, 8)}.md` : `修复证据包-${id.slice(0, 8)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function EvidencePage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [exports, setExports] = useState<EvidenceExport[]>([]);
  const [collectionId, setCollectionId] = useState('');
  const [planId, setPlanId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const loadExports = async (cid: string) => {
    const data = await api<EvidenceExport[]>(`/evidence?${cid ? `collectionId=${cid}` : ''}`);
    setExports(data);
  };

  useEffect(() => {
    Promise.all([api<Collection[]>('/collections'), api<RestorationPlan[]>('/plans')]).then(([c, p]) => {
      setCollections(c);
      setPlans(p);
      if (c[0]) { setCollectionId(c[0].id); loadExports(c[0].id); }
    });
  }, []);

  const switchCollection = (cid: string) => {
    setCollectionId(cid);
    setPlanId('');
    loadExports(cid);
  };

  const collectionPlans = plans.filter((p) => p.collectionId === collectionId);

  const generate = async () => {
    setBusy(true); setErr(''); setOk('');
    try {
      const ex = await api<EvidenceExport>('/evidence', {
        method: 'POST',
        body: JSON.stringify({ collectionId, planId: planId || undefined }),
      });
      setOk(`证据包已生成（${(ex.fileSize / 1024).toFixed(1)} KB），含完整证据链（JSON + Markdown）`);
      loadExports(collectionId);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ErrorNote message={err} />
      <OkNote message={ok} />

      <Card title="生成证据包">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ minWidth: 260, marginBottom: 0 }}>
            <label>藏品 *</label>
            <select value={collectionId} onChange={(e) => switchCollection(e.target.value)}>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}（{c.accessionNo}）</option>)}
            </select>
          </div>
          <div className="field" style={{ minWidth: 260, marginBottom: 0 }}>
            <label>限定计划（可选）</label>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">不限定（导出全部计划与记录）</option>
              {collectionPlans.map((p) => <option key={p.id} value={p.id}>v{p.version} {p.title}</option>)}
            </select>
          </div>
          <Btn variant="primary" onClick={generate} disabled={busy || !collectionId}>{busy ? '生成中…' : '📦 生成证据包'}</Btn>
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          证据包聚合：藏品档案 · 检查影像（对象存储索引） · 状况评估 · 修复计划与分阶段方案 · 多轮审批与意见 ·
          材料批次与使用追溯 · 操作日志 · 环境观测 · 复查记录 · 全量审计轨迹；输出为 JSON 与 Markdown 双格式并写入对象存储。
        </div>
      </Card>

      <Card title={`历史证据包（${exports.length}）`}>
        {exports.length === 0 && <Empty text="尚未生成证据包" />}
        <table className="tbl">
          <thead><tr><th>状态</th><th>藏品</th><th>大小</th><th>申请人</th><th>生成时间</th><th>下载</th></tr></thead>
          <tbody>
            {exports.map((ex) => (
              <tr key={ex.id}>
                <td><StatusBadge status={ex.status} map={{ DONE: '已完成', PENDING: '生成中', FAILED: '失败' }} /></td>
                <td><Link to={`/collections/${ex.collection?.id}`}>{ex.collection?.name}</Link></td>
                <td>{ex.fileSize ? `${(ex.fileSize / 1024).toFixed(1)} KB` : '—'}</td>
                <td className="small">{ex.requestedBy?.name}</td>
                <td className="small">{fmtDateTime(ex.createdAt)}</td>
                <td>
                  {ex.status === 'DONE' && (
                    <>
                      <Btn size="sm" onClick={() => downloadExport(ex.id, 'md')}>Markdown</Btn>{' '}
                      <Btn size="sm" onClick={() => downloadExport(ex.id, 'json')}>JSON</Btn>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
