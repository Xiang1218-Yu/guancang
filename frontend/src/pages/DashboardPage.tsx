import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { dashboardApi } from '../api';
import type { DashboardStats, OperationType } from '../types';

const operationTypeLabels: Record<OperationType, string> = {
  step_started: '步骤开始',
  step_completed: '步骤完成',
  material_applied: '材料使用',
  observation_recorded: '观测记录',
  damage_noted: '损伤记录',
  plan_submitted: '计划提交',
  plan_approved: '审批通过',
  plan_rejected: '审批拒绝',
  plan_returned: '退回修改',
  plan_resubmitted: '计划重新提交',
  plan_completed: '计划完成',
  other: '其他',
};

interface TrendItem {
  month: string;
  newCollections: number;
  completedPlans: number;
  approvals: number;
}

interface StatCardConfig {
  label: string;
  value: number;
  variant: '' | 'success' | 'warning' | 'danger' | 'purple';
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([dashboardApi.stats(), dashboardApi.trends()])
      .then(([s, t]) => {
        if (!active) return;
        setStats(s);
        setTrends(Array.isArray(t) ? (t as TrendItem[]) : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || '加载仪表盘数据失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
        <span>加载中...</span>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">⚠️</div>
        <div>{error || '暂无数据'}</div>
      </div>
    );
  }

  const statCards: StatCardConfig[] = [
    { label: '藏品总数', value: stats.collections.total, variant: '' },
    { label: '修复中', value: stats.collections.underRestoration, variant: 'purple' },
    { label: '已完成', value: stats.collections.completed, variant: 'success' },
    { label: '计划总数', value: stats.plans.total, variant: '' },
    { label: '进行中', value: stats.plans.inProgress, variant: 'purple' },
    { label: '待审批', value: stats.approvals.pending, variant: 'warning' },
    { label: '材料总数', value: stats.materials.total, variant: '' },
    { label: '库存预警', value: stats.materials.lowStock, variant: 'danger' },
    { label: '环境告警', value: stats.environmentAlerts, variant: 'danger' },
  ];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">系统总览</h1>
        <p className="page-subtitle">馆藏修复全流程数据概览</p>
      </div>

      {stats.pendingApprovalsCount > 0 && (
        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid var(--color-accent)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
          onClick={() => navigate('/approvals')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 24 }}>🔔</span>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>
                您有 {stats.pendingApprovalsCount} 条待审批事项
              </div>
              <div className="text-muted text-sm">点击前往审批队列处理</div>
            </div>
          </div>
          <button className="btn-primary btn-sm">前往审批</button>
        </div>
      )}

      <div className="stats-grid">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`stat-card${card.variant ? ` ${card.variant}` : ''}`}
          >
            <div className="stat-value">{card.value}</div>
            <div className="stat-label">{card.label}</div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">近六月趋势</div>
          </div>
          {trends.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={trends} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="newCollections" name="新增藏品" fill="#2c5282" radius={[3, 3, 0, 0]} />
                <Bar dataKey="completedPlans" name="完成计划" fill="#276749" radius={[3, 3, 0, 0]} />
                <Bar dataKey="approvals" name="审批处理" fill="#d69e2e" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">暂无趋势数据</div>
          )}
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">最近活动</div>
          </div>
          {stats.recentActivities.length > 0 ? (
            <div>
              {stats.recentActivities.map((activity) => (
                <div
                  key={activity.id}
                  style={{
                    padding: '10px 0',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span
                      className="badge badge-info"
                      style={{ flexShrink: 0, alignSelf: 'flex-start' }}
                    >
                      {operationTypeLabels[activity.operationType] || '其他'}
                    </span>
                    <span className="text-muted text-sm" style={{ whiteSpace: 'nowrap' }}>
                      {dayjs(activity.operatedAt).format('YYYY-MM-DD HH:mm')}
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 13,
                      color: 'var(--color-text-secondary)',
                      wordBreak: 'break-word',
                    }}
                  >
                    {activity.description}
                  </div>
                  <div className="text-muted text-sm" style={{ marginTop: 4 }}>
                    操作人：{activity.operator?.displayName || '未知'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">暂无活动记录</div>
          )}
        </div>
      </div>
    </div>
  );
}
