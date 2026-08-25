import { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import { evidenceApi } from '../../api';
import type { AuditLog } from '../../types';
import { actionLabels } from './constants';

export default function AuditTab({ planId }: { planId: string }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    evidenceApi.auditTrail(planId)
      .then((data: AuditLog[] | { items: AuditLog[] }) => {
        setLogs(Array.isArray(data) ? data : (data.items || []));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [planId]);

  if (loading) {
    return <div className="loading"><div className="spinner" />加载审计追踪...</div>;
  }

  return (
    <div className="card">
      <div className="card-title mb-16">审计追踪</div>
      {logs.length === 0 ? (
        <div className="empty-state">暂无审计记录</div>
      ) : (
        <div className="timeline">
          {logs.map((log) => (
            <div key={log.id} className="timeline-item">
              <div className="timeline-date">{dayjs(log.timestamp).format('YYYY-MM-DD HH:mm:ss')}</div>
              <div className="timeline-title">{actionLabels[log.action] || log.action}</div>
              <div className="timeline-desc">{log.description}</div>
              <div className="text-sm text-muted">操作人：{log.actor?.displayName || '-'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
