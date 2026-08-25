import { useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import type { RestorationPlan } from '../../types';
import { stageLabels, decisionLabels, decisionBadgeClass, actionLabels } from './constants';

interface Props {
  plan: RestorationPlan;
  canReview: boolean;
}

export default function ApprovalsTab({ plan, canReview }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const approvals = plan.approvals || [];
  const hasPending = approvals.some((a) => a.decision === 'pending');

  return (
    <div>
      {hasPending && canReview && (
        <div className="card" style={{ background: 'var(--color-info-bg)', marginBottom: 16 }}>
          <div className="flex-between">
            <span>有等待审批的记录</span>
            <Link to="/approvals" className="btn-primary btn-sm">前往审批</Link>
          </div>
        </div>
      )}
      {approvals.length === 0 ? (
        <div className="card empty-state">暂无审批记录</div>
      ) : (
        approvals.map((approval) => (
          <div key={approval.id} className="card">
            <div className="flex-between">
              <div>
                <span className="font-bold">{stageLabels[approval.stage]}</span>
                <span className={decisionBadgeClass[approval.decision]} style={{ marginLeft: 8 }}>
                  {decisionLabels[approval.decision]}
                </span>
                <span className="text-muted text-sm" style={{ marginLeft: 8 }}>第{approval.round}轮</span>
              </div>
              <button
                className="btn-ghost btn-sm"
                onClick={() => setExpanded({ ...expanded, [approval.id]: !expanded[approval.id] })}
              >
                {expanded[approval.id] ? '收起' : '展开'}
              </button>
            </div>
            <div className="text-sm text-muted mt-8">
              审批人：{approval.reviewer?.displayName || '-'}
              {' · '}请求时间：{dayjs(approval.requestedAt).format('YYYY-MM-DD HH:mm')}
              {approval.decidedAt && ` · 决定时间：${dayjs(approval.decidedAt).format('YYYY-MM-DD HH:mm')}`}
            </div>
            {approval.comments && (
              <div className="mt-8 text-sm">意见：{approval.comments}</div>
            )}
            {approval.conditions && (
              <div className="mt-8 text-sm">附加条件：{approval.conditions}</div>
            )}
            {expanded[approval.id] && approval.auditLogs && approval.auditLogs.length > 0 && (
              <div className="mt-16" style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                <div className="font-bold text-sm mb-8">审计日志</div>
                <table className="table">
                  <thead>
                    <tr><th>时间</th><th>动作</th><th>描述</th><th>操作人</th></tr>
                  </thead>
                  <tbody>
                    {approval.auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{dayjs(log.timestamp).format('YYYY-MM-DD HH:mm')}</td>
                        <td>{actionLabels[log.action] || log.action}</td>
                        <td>{log.description}</td>
                        <td>{log.actor?.displayName || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
