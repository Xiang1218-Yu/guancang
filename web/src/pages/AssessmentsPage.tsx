import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Collection, ConditionReport, fmtDate, GRADE_LABEL } from '../api';
import { Btn, Card, Empty, ErrorNote, Modal, todayStr } from '../components/ui';
import { useAuth } from '../auth';

interface ReportWithCollection extends ConditionReport {
  collection?: Collection;
}

export default function AssessmentsPage() {
  const { user } = useAuth();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [reports, setReports] = useState<ReportWithCollection[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ collectionId: '', assessedDate: todayStr(), grade: 'C', conditionDetail: '', recommendation: '' });

  const load = async () => {
    const cols = await api<Collection[]>('/collections');
    setCollections(cols);
    if (!form.collectionId && cols[0]) setForm((f) => ({ ...f, collectionId: f.collectionId || cols[0].id }));
    const all: ReportWithCollection[] = [];
    for (const c of cols) {
      const rs = await api<ConditionReport[]>(`/collections/${c.id}/reports`);
      all.push(...rs.map((r) => ({ ...r, collection: c })));
    }
    all.sort((a, b) => (a.assessedDate < b.assessedDate ? 1 : -1));
    setReports(all);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const submit = async () => {
    setErr('');
    try {
      await api(`/collections/${form.collectionId}/reports`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowCreate(false);
      setForm({ ...form, conditionDetail: '', recommendation: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const canAssess = user?.role === 'RESTORER' || user?.role === 'MANAGER';

  return (
    <div>
      <ErrorNote message={err} />
      <div className="filter-bar">
        <span className="muted">共 {reports.length} 条状况评估记录</span>
        <div style={{ flex: 1 }} />
        {canAssess && <Btn variant="primary" onClick={() => setShowCreate(true)}>＋ 新增状况评估</Btn>}
      </div>

      {reports.length === 0 && <Empty text="暂无状况评估" />}
      {reports.map((r) => (
        <Card key={r.id}>
          <div className="card-title-row">
            <span className="badge badge-grade">{GRADE_LABEL[r.grade] || r.grade}</span>
            <h3 style={{ margin: 0 }}>
              <Link to={`/collections/${r.collectionId}`}>{r.collection?.name}</Link>
            </h3>
            <span className="muted small" style={{ marginLeft: 'auto' }}>
              {fmtDate(r.assessedDate)} · 评估人 {r.assessor?.name}
            </span>
          </div>
          <dl className="kv">
            <dt>现状病害</dt><dd>{r.conditionDetail}</dd>
            {r.recommendation && <><dt>修复建议</dt><dd>{r.recommendation}</dd></>}
          </dl>
        </Card>
      ))}

      {showCreate && (
        <Modal title="新增状况评估" onClose={() => setShowCreate(false)}>
          <div className="grid grid-2">
            <div className="field">
              <label>藏品 *</label>
              <select value={form.collectionId} onChange={(e) => setForm({ ...form, collectionId: e.target.value })}>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}（{c.accessionNo}）</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>评估日期 *</label>
              <input type="date" value={form.assessedDate} onChange={(e) => setForm({ ...form, assessedDate: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label>状况等级 *</label>
            <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
              {Object.entries(GRADE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>现状 / 病害描述 *</label>
            <textarea value={form.conditionDetail} onChange={(e) => setForm({ ...form, conditionDetail: e.target.value })} placeholder="描述损伤部位、程度、病害类型…" />
          </div>
          <div className="field">
            <label>修复建议</label>
            <textarea value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} />
          </div>
          <div className="modal-actions">
            <Btn onClick={() => setShowCreate(false)}>取消</Btn>
            <Btn variant="primary" onClick={submit} disabled={!form.conditionDetail}>保存评估</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
