import { useState } from 'react';
import dayjs from 'dayjs';
import { plansApi } from '../../api';
import type { RestorationPlan } from '../../types';

interface Props {
  plan: RestorationPlan;
  onRefresh: () => void;
  setError: (s: string) => void;
}

export default function PlanInfoTab({ plan, onRefresh, setError }: Props) {
  const [form, setForm] = useState({
    title: plan.title,
    summary: plan.summary || '',
    objective: plan.objective || '',
    riskAssessment: plan.riskAssessment || '',
    expectedOutcome: plan.expectedOutcome || '',
    expectedEndDate: plan.expectedEndDate ? dayjs(plan.expectedEndDate).format('YYYY-MM-DD') : '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await plansApi.update(plan.id, {
        title: form.title,
        summary: form.summary,
        objective: form.objective,
        riskAssessment: form.riskAssessment,
        expectedOutcome: form.expectedOutcome,
        expectedEndDate: form.expectedEndDate || undefined,
      });
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div className="form-group">
        <label>计划标题</label>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </div>
      <div className="form-group">
        <label>摘要</label>
        <textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
      </div>
      <div className="form-group">
        <label>修复目标</label>
        <textarea value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label>风险评估</label>
          <textarea value={form.riskAssessment} onChange={(e) => setForm({ ...form, riskAssessment: e.target.value })} />
        </div>
        <div className="form-group">
          <label>预期成果</label>
          <textarea value={form.expectedOutcome} onChange={(e) => setForm({ ...form, expectedOutcome: e.target.value })} />
        </div>
      </div>
      <div className="form-group">
        <label>预计完成日期</label>
        <input
          type="date"
          value={form.expectedEndDate}
          onChange={(e) => setForm({ ...form, expectedEndDate: e.target.value })}
        />
      </div>
      <div className="form-actions">
        <button className="btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? '保存中...' : '保存'}
        </button>
      </div>
    </div>
  );
}
