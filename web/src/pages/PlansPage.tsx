import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, Collection, fmtDateTime, PLAN_STATUS_LABEL, RestorationPlan } from '../api';
import { Btn, Card, Empty, StatusBadge } from '../components/ui';
import { useAuth } from '../auth';

export default function PlansPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    Promise.all([api<RestorationPlan[]>('/plans'), api<Collection[]>('/collections')]).then(([p, c]) => {
      setPlans(p);
      setCollections(c);
    });
  }, []);

  const colName = (id: string) => collections.find((c) => c.id === id)?.name || id;
  const shown = filter ? plans.filter((p) => p.status === filter) : plans;

  return (
    <div>
      <div className="filter-bar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">全部状态</option>
          {Object.entries(PLAN_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="muted">共 {shown.length} 版计划</span>
        <div style={{ flex: 1 }} />
        {user?.role === 'RESTORER' && <Link to="/plans/new"><Btn variant="primary">＋ 新建修复计划</Btn></Link>}
      </div>

      {shown.length === 0 && <Empty text="暂无修复计划" />}
      {shown.map((p) => (
        <Card key={p.id}>
          <div className="card-title-row">
            <Link to={`/plans/${p.id}`} style={{ fontSize: 15, fontWeight: 700 }}>{p.title}</Link>
            <span className="muted small">v{p.version}</span>
            <StatusBadge status={p.status} map={PLAN_STATUS_LABEL} />
          </div>
          <div className="muted small" style={{ marginBottom: 8 }}>
            藏品：<Link to={`/collections/${p.collectionId}`}>{colName(p.collectionId)}</Link>
            {' '}· {p.phaseCount || 0} 个阶段 · 编制人 {p.createdBy?.name}
          </div>
          <div className="small muted">{p.summary}</div>
          <div className="small muted" style={{ marginTop: 8 }}>更新于 {fmtDateTime(p.updatedAt)}</div>
        </Card>
      ))}
    </div>
  );
}
