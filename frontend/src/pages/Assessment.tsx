import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, fmtDate } from '../components';
import type { Collection, Assessment as A, Condition } from '../types';

export default function Assessment() {
  const { user } = useAuth();
  const [sp, setSp] = useSearchParams();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [cid, setCid] = useState(sp.get('collectionId') || '');
  const [list, setList] = useState<A[]>([]);
  const [form, setForm] = useState<any>({ riskLevel: 'medium', conditions: [] });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    api.get('/collections').then((r) => {
      setCollections(r.data);
      if (!cid && r.data.length) setCid(r.data[0].id);
    });
  }, []);

  useEffect(() => {
    if (cid) api.get(`/collections/${cid}/assessments`).then((r) => setList(r.data));
  }, [cid]);

  const addCond = () => setForm({
    ...form,
    conditions: [...form.conditions, { type: '', severity: 'medium', location: '', note: '' } as Condition],
  });
  const updCond = (i: number, k: keyof Condition, v: string) => {
    const cs = [...form.conditions]; (cs[i] as any)[k] = v; setForm({ ...form, conditions: cs });
  };
  const rmCond = (i: number) => setForm({ ...form, conditions: form.conditions.filter((_: any, j: number) => j !== i) });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post(`/collections/${cid}/assessments`, form);
    setForm({ riskLevel: 'medium', conditions: [] });
    setShowForm(false);
    api.get(`/collections/${cid}/assessments`).then((r) => setList(r.data));
  };

  const canAssess = user?.role === 'restorer' || user?.role === 'manager' || user?.role === 'admin';

  return (
    <div>
      <div className="page-head">
        <h2>状况评估</h2>
        <p>登记藏品病害与损伤情况，为修复方案提供依据</p>
      </div>

      <div className="card">
        <div className="row spread">
          <label className="field" style={{ margin: 0, minWidth: 320 }}>
            <span>选择藏品</span>
            <select value={cid} onChange={(e) => { setCid(e.target.value); setSp({ collectionId: e.target.value }); }}>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.accessionNumber} · {c.name}</option>)}
            </select>
          </label>
          {canAssess && <button className="btn" onClick={() => setShowForm(!showForm)}>{showForm ? '取消' : '+ 新建评估'}</button>}
        </div>
      </div>

      {showForm && (
        <div className="card">
          <h3>新建状况评估</h3>
          <form onSubmit={save}>
            <div className="grid c2">
              <label className="field"><span>评估标题 *</span>
                <input required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
              <label className="field"><span>总体风险等级</span>
                <select value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}>
                  <option value="low">低</option><option value="medium">中</option><option value="high">高</option>
                </select>
              </label>
            </div>
            <label className="field"><span>评估结论</span>
              <textarea value={form.summary || ''} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
            </label>
            <div className="spread mb">
              <div className="section-title" style={{ margin: 0 }}>病害/损伤明细</div>
              <button type="button" className="btn ghost sm" onClick={addCond}>+ 添加</button>
            </div>
            {form.conditions.map((cond: Condition, i: number) => (
              <div key={i} className="row mb">
                <input placeholder="病害类型" value={cond.type} onChange={(e) => updCond(i, 'type', e.target.value)} style={{ flex: 1 }} />
                <select value={cond.severity} onChange={(e) => updCond(i, 'severity', e.target.value)} style={{ width: 90 }}>
                  <option value="low">轻微</option><option value="medium">中等</option><option value="high">严重</option>
                </select>
                <input placeholder="位置" value={cond.location} onChange={(e) => updCond(i, 'location', e.target.value)} style={{ flex: 1 }} />
                <input placeholder="备注" value={cond.note} onChange={(e) => updCond(i, 'note', e.target.value)} style={{ flex: 1 }} />
                <button type="button" className="btn ghost sm" onClick={() => rmCond(i)}>×</button>
              </div>
            ))}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn">保存评估</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h3>评估记录</h3>
        {list.length === 0 ? <Empty text="暂无状况评估" /> : list.map((a) => (
          <div key={a.id} className="phase-item">
            <div className="spread">
              <strong>{a.title}</strong>
              <span>风险 <Badge kind="risk" value={a.riskLevel} /></span>
            </div>
            <div className="small muted">{a.assessedBy} · {fmtDate(a.createdAt)}</div>
            {a.summary && <p className="small mt">{a.summary}</p>}
            {a.conditions.length > 0 && (
              <table className="mt">
                <thead><tr><th>病害类型</th><th>严重度</th><th>位置</th><th>备注</th></tr></thead>
                <tbody>
                  {a.conditions.map((cond, i) => (
                    <tr key={i}>
                      <td>{cond.type}</td>
                      <td><Badge kind="severity" value={cond.severity} /></td>
                      <td>{cond.location}</td>
                      <td className="small">{cond.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
