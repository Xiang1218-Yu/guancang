import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { LABELS } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Stat, fmtDate } from '../components';
import type { Collection, EvidenceChain } from '../types';

export default function Evidence() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [cid, setCid] = useState(sp.get('collectionId') || '');
  const [chain, setChain] = useState<EvidenceChain | null>(null);
  const [exports, setExports] = useState<any[]>([]);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api.get('/collections').then((r) => { setCollections(r.data); if (!cid && r.data.length) setCid(r.data[0].id); });
  }, []);

  const load = () => {
    if (!cid) return;
    api.get(`/evidence/chain/${cid}`).then((r) => setChain(r.data));
    api.get(`/evidence/exports?collectionId=${cid}`).then((r) => setExports(r.data));
  };
  useEffect(() => { load(); }, [cid]);

  const canExport = user?.role === 'manager' || user?.role === 'committee' || user?.role === 'admin';

  const doExport = async () => {
    setExporting(true);
    try {
      await api.post(`/evidence/exports/${cid}`);
      load();
    } finally { setExporting(false); }
  };

  const s = chain?.summary;

  return (
    <div>
      <div className="page-head spread">
        <div>
          <h2>证据导出</h2>
          <p>复查时回溯完整证据链：为什么采用该方案、谁批准、用了什么材料、是否出现新损伤</p>
        </div>
        {canExport && <button className="btn" onClick={doExport} disabled={!cid || exporting}>{exporting ? '导出中…' : '⎙ 生成证据链快照'}</button>}
      </div>

      <div className="card">
        <label className="field" style={{ maxWidth: 400, margin: 0 }}>
          <span>选择藏品</span>
          <select value={cid} onChange={(e) => setCid(e.target.value)}>
            {collections.map((c) => <option key={c.id} value={c.id}>{c.accessionNumber} · {c.name}</option>)}
          </select>
        </label>
      </div>

      {!chain ? <Empty text="加载中…" /> : (
        <>
          <div className="grid c4 mb">
            <Stat num={s!.assessmentCount} label="状况评估" />
            <Stat num={s!.approvedPlans + '/' + s!.planCount} label="通过/总计划" />
            <Stat num={s!.materialsUsed} label="使用材料批次" />
            <Stat num={s!.newDamageDetected ? '是' : '否'} label="修复后新损伤" warn={s!.newDamageDetected} />
          </div>

          {/* 四个关键问题 */}
          <div className="card">
            <h3>证据链关键结论</h3>
            <div className="grid c2">
              <div className="phase-item">
                <div className="section-title" style={{ margin: 0 }}>为什么采用这个方案？</div>
                {chain.plans.length === 0 ? <span className="muted small">暂无修复计划</span> :
                  chain.plans.map((p) => (
                    <div key={p.id} className="small mt">
                      <b>{p.title}</b> <Badge kind="planStatus" value={p.status} />
                      <div className="muted">{p.rationale || '（未填写方案理由）'}</div>
                    </div>
                  ))}
              </div>
              <div className="phase-item">
                <div className="section-title" style={{ margin: 0 }}>谁批准？</div>
                {chain.plans.flatMap((p) => p.approvals || []).length === 0 ? <span className="muted small">暂无审批记录</span> :
                  chain.plans.flatMap((p) => (p.approvals || []).map((ap) => (
                    <div key={ap.id} className="small mt">
                      v{ap.planVersion} <Badge kind="approvalStatus" value={ap.status} />
                      {ap.steps.filter((st) => st.decision !== 'pending').map((st) => (
                        <span key={st.id} className="muted"> · {LABELS.role[st.approverRole]}{st.decidedBy ? `(${st.decidedBy})` : ''} {LABELS.decision[st.decision]}</span>
                      ))}
                    </div>
                  )))}
              </div>
              <div className="phase-item">
                <div className="section-title" style={{ margin: 0 }}>用了什么材料？</div>
                {chain.operationLogs.flatMap((l) => l.materials || []).length === 0 ? <span className="muted small">暂无材料使用记录</span> : (
                  <div className="tag-list mt">
                    {Array.from(new Map(chain.operationLogs.flatMap((l) => (l.materials || []).map((m) => [m.id, m]))).values())
                      .map((m: any) => <span key={m.id} className="chip">{m.name}（{m.batchNumber}）</span>)}
                  </div>
                )}
              </div>
              <div className="phase-item">
                <div className="section-title" style={{ margin: 0 }}>修复后是否出现新损伤？</div>
                <div className="small mt">
                  {s!.newDamageDetected
                    ? <span className="badge red">检测到 {s!.newDamageImageCount} 处标记为"新损伤"的影像</span>
                    : <span className="badge green">未记录新损伤</span>}
                </div>
                <div className="small muted mt">环境超标 {s!.outOfRangeObservations} 次 / 共 {s!.observationCount} 次观测</div>
              </div>
            </div>
          </div>

          {/* 完整时间线 */}
          <div className="card">
            <h3>完整证据时间线</h3>
            <EvidenceTimeline chain={chain} />
          </div>

          <div className="card">
            <h3>导出历史</h3>
            {exports.length === 0 ? <Empty text="尚未生成证据链快照" /> : (
              <table>
                <thead><tr><th>标题</th><th>摘要</th><th>导出人</th><th>时间</th><th></th></tr></thead>
                <tbody>
                  {exports.map((e) => (
                    <tr key={e.id}>
                      <td>{e.title}</td>
                      <td className="small muted">计划{e.summary?.planCount} · 材料{e.summary?.materialsUsed} · 观测{e.summary?.observationCount}</td>
                      <td>{e.exportedBy}</td>
                      <td className="small muted">{fmtDate(e.createdAt)}</td>
                      <td>{e.downloadUrl ? <a href={e.downloadUrl} target="_blank">下载 JSON</a> : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function EvidenceTimeline({ chain }: { chain: EvidenceChain }) {
  type Ev = { at: string; cls: string; title: string; desc?: string };
  const events: Ev[] = [];
  events.push({ at: chain.collection.createdAt, cls: '', title: `建立藏品档案：${chain.collection.name}`, desc: chain.collection.accessionNumber });
  chain.assessments.forEach((a) => events.push({ at: a.createdAt, cls: '', title: `状况评估：${a.title}`, desc: `风险 ${LABELS.risk[a.riskLevel]} · ${a.summary || ''}` }));
  chain.plans.forEach((p) => {
    events.push({ at: p.createdAt, cls: '', title: `制定修复计划：${p.title} (v${p.version})`, desc: p.rationale });
    (p.approvals || []).forEach((ap) => ap.steps.filter((s) => s.decidedAt).forEach((s) => {
      const cls = s.decision === 'approve' ? 'approve' : s.decision === 'return' ? 'return' : s.decision === 'reject' ? 'reject' : '';
      events.push({ at: s.decidedAt!, cls, title: `${LABELS.role[s.approverRole]} ${LABELS.decision[s.decision]}：${p.title} v${ap.planVersion}`, desc: `${s.decidedBy || ''} ${s.comment || ''}` });
    }));
  });
  chain.operationLogs.forEach((l) => events.push({ at: l.performedAt, cls: '', title: `操作：${l.action}`, desc: `${l.detail || ''}${(l.materials || []).length ? ' · 材料：' + l.materials!.map((m) => m.name).join('、') : ''}` }));
  chain.environmentObservations.forEach((o) => events.push({ at: o.observedAt, cls: o.outOfRange ? 'reject' : 'env', title: `环境观测${o.outOfRange ? '（超标）' : ''}`, desc: `${o.location || ''} ${o.temperature ?? '-'}℃ / ${o.humidity ?? '-'}%` }));
  chain.images.forEach((im) => events.push({ at: im.createdAt, cls: im.kind === 'damage' ? 'reject' : '', title: `上传影像（${LABELS.imageKind[im.kind]}）`, desc: im.caption || im.fileName }));

  events.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  if (events.length === 0) return <Empty text="暂无证据记录" />;
  return (
    <div className="timeline">
      {events.map((e, i) => (
        <div key={i} className={`tl-item ${e.cls}`}>
          <div className="tl-time">{fmtDate(e.at)}</div>
          <div className="tl-title">{e.title}</div>
          {e.desc && <div className="small muted">{e.desc}</div>}
        </div>
      ))}
    </div>
  );
}
