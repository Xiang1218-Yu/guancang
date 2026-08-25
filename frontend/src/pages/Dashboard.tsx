import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { LABELS } from '../api';
import { Stat, Badge, Empty, fmtDate } from '../components';
import type { DashboardOverview } from '../types';

export default function Dashboard() {
  const [data, setData] = useState<DashboardOverview | null>(null);

  useEffect(() => {
    api.get('/dashboard/overview').then((r) => setData(r.data));
  }, []);

  if (!data) return <div className="empty">加载中…</div>;
  const { totals } = data;

  return (
    <div>
      <div className="page-head">
        <h2>总览</h2>
        <p>馆藏修复证据链的整体进度与待办概况</p>
      </div>

      <div className="grid c4 mb">
        <Stat num={totals.collections} label="在管藏品" />
        <Stat num={totals.plans} label="修复计划" />
        <Stat num={totals.pendingApprovals} label="待处理审批" warn={totals.pendingApprovals > 0} />
        <Stat num={totals.materials} label="材料批次" />
        <Stat num={totals.observations} label="环境观测记录" />
        <Stat num={totals.outOfRangeObservations} label="环境超标次数" warn={totals.outOfRangeObservations > 0} />
      </div>

      <div className="grid c2">
        <div className="card">
          <h3>藏品状态分布</h3>
          {Object.entries(data.collectionStatus).filter(([, v]) => v > 0).length === 0 ? (
            <Empty text="暂无藏品" />
          ) : (
            <table>
              <tbody>
                {Object.entries(data.collectionStatus).map(([k, v]) => (
                  <tr key={k}>
                    <td><Badge kind="collectionStatus" value={k} /></td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h3>修复计划状态分布</h3>
          <table>
            <tbody>
              {Object.entries(data.planStatus).map(([k, v]) => (
                <tr key={k}>
                  <td><Badge kind="planStatus" value={k} /></td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>待处理审批</h3>
        {data.pendingApprovals.length === 0 ? (
          <Empty text="当前没有待处理的审批" />
        ) : (
          <table>
            <thead>
              <tr>
                <th>藏品</th><th>计划</th><th>当前审批角色</th><th>提交人</th><th>提交时间</th><th></th>
              </tr>
            </thead>
            <tbody>
              {data.pendingApprovals.map((a) => (
                <tr key={a.id}>
                  <td>{a.collectionName}</td>
                  <td>{a.planTitle}</td>
                  <td><Badge kind="role" value={a.currentRole} /></td>
                  <td>{a.submittedBy}</td>
                  <td className="small muted">{fmtDate(a.createdAt)}</td>
                  <td><Link to="/approvals">前往处理 →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>近期活动（审计记录）</h3>
        {data.recentActivity.length === 0 ? (
          <Empty text="暂无活动" />
        ) : (
          <div className="timeline">
            {data.recentActivity.map((a) => (
              <div key={a.id} className="tl-item">
                <div className="tl-time">{fmtDate(a.createdAt)}</div>
                <div className="tl-title">
                  {LABELS.audit[a.action] || a.action}
                  {a.actorName && <span className="muted small"> · {a.actorName}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
