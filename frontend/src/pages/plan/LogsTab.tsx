import { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import { plansApi } from '../../api';
import type { RestorationPlan, OperationLog, OperationType } from '../../types';

const operationTypeOptions: { value: OperationType; label: string }[] = [
  { value: 'step_started', label: '步骤开始' },
  { value: 'step_completed', label: '步骤完成' },
  { value: 'material_applied', label: '材料使用' },
  { value: 'observation_recorded', label: '观测记录' },
  { value: 'damage_noted', label: '损伤记录' },
  { value: 'plan_submitted', label: '计划提交' },
  { value: 'plan_approved', label: '计划批准' },
  { value: 'plan_rejected', label: '计划拒绝' },
  { value: 'plan_returned', label: '计划退回' },
  { value: 'plan_resubmitted', label: '重新提交' },
  { value: 'plan_completed', label: '计划完成' },
  { value: 'other', label: '其他' },
];

interface Props {
  plan: RestorationPlan;
  onRefresh: () => void;
  setError: (s: string) => void;
}

export default function LogsTab({ plan, onRefresh, setError }: Props) {
  const [logs, setLogs] = useState<OperationLog[]>(plan.operationLogs || []);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    operationType: 'other' as OperationType,
    description: '',
    details: '',
  });

  useEffect(() => {
    plansApi.getLogs(plan.id).then(setLogs).catch(() => {});
  }, [plan.id]);

  const handleAdd = async () => {
    if (!form.description) return;
    try {
      await plansApi.addLog(plan.id, {
        operationType: form.operationType,
        description: form.description,
        details: form.details ? JSON.parse(form.details) : undefined,
      });
      setShowModal(false);
      setForm({ operationType: 'other', description: '', details: '' });
      const updated = await plansApi.getLogs(plan.id);
      setLogs(updated);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.message || '添加日志失败');
    }
  };

  return (
    <div>
      <div className="flex-between mb-16">
        <div className="text-muted">共 {logs.length} 条日志</div>
        <button className="btn-primary btn-sm" onClick={() => setShowModal(true)}>+ 添加日志</button>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr><th>时间</th><th>类型</th><th>操作人</th><th>描述</th></tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={4} className="empty-state">暂无操作日志</td></tr>
            ) : logs.map((log) => (
              <tr key={log.id}>
                <td>{dayjs(log.operatedAt).format('YYYY-MM-DD HH:mm')}</td>
                <td>{operationTypeOptions.find((o) => o.value === log.operationType)?.label || log.operationType}</td>
                <td>{log.operator?.displayName || '-'}</td>
                <td>{log.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">添加操作日志</div>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>操作类型</label>
                <select
                  value={form.operationType}
                  onChange={(e) => setForm({ ...form, operationType: e.target.value as OperationType })}
                >
                  {operationTypeOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>描述</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>详情（JSON，可选）</label>
                <textarea
                  value={form.details}
                  onChange={(e) => setForm({ ...form, details: e.target.value })}
                  placeholder='{"key": "value"}'
                />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setShowModal(false)}>取消</button>
                <button className="btn-primary" onClick={handleAdd}>保存</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
