import { useState } from 'react';
import { plansApi } from '../../api';
import type { RestorationPlan, RestorationStep } from '../../types';
import { stepStatusLabels } from './constants';

interface Props {
  plan: RestorationPlan;
  onRefresh: () => void;
  setError: (s: string) => void;
}

export default function StepsTab({ plan, onRefresh, setError }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [editingStep, setEditingStep] = useState<RestorationStep | null>(null);
  const [form, setForm] = useState({
    orderIndex: 1, title: '', description: '', technique: '', tools: '', phase: 1,
  });

  const openAdd = () => {
    setEditingStep(null);
    setForm({
      orderIndex: (plan.steps?.length || 0) + 1,
      title: '', description: '', technique: '', tools: '', phase: 1,
    });
    setShowModal(true);
  };

  const openEdit = (step: RestorationStep) => {
    setEditingStep(step);
    setForm({
      orderIndex: step.orderIndex, title: step.title, description: step.description || '',
      technique: step.technique || '', tools: step.tools || '', phase: step.phase,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.title) return;
    try {
      if (editingStep) {
        await plansApi.updateStep(plan.id, editingStep.id, form);
      } else {
        await plansApi.addStep(plan.id, form);
      }
      setShowModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.message || '保存步骤失败');
    }
  };

  const handleDelete = async (stepId: string) => {
    if (!confirm('确定删除此步骤？')) return;
    try {
      await plansApi.deleteStep(plan.id, stepId);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.message || '删除失败');
    }
  };

  const handleStepAction = async (step: RestorationStep, action: 'start' | 'complete') => {
    try {
      if (action === 'start') await plansApi.startStep(plan.id, step.id);
      else await plansApi.completeStep(plan.id, step.id);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.message || '操作失败');
    }
  };

  const sortedSteps = [...(plan.steps || [])].sort((a, b) => a.orderIndex - b.orderIndex);

  return (
    <div>
      <div className="flex-between mb-16">
        <div className="text-muted">共 {sortedSteps.length} 个步骤</div>
        <button className="btn-primary btn-sm" onClick={openAdd}>+ 添加步骤</button>
      </div>
      {sortedSteps.length === 0 ? (
        <div className="card empty-state">暂无修复步骤，点击"添加步骤"创建</div>
      ) : (
        <ul className="step-list">
          {sortedSteps.map((step) => (
            <li key={step.id} className={`step-item ${step.status}`}>
              <div className="step-number">{step.orderIndex}</div>
              <div className="step-content">
                <div className="flex-between">
                  <div>
                    <span className="step-title">{step.title}</span>
                    <span
                      className={`badge status-${step.status === 'in_progress' ? 'in_progress' : step.status}`}
                      style={{ marginLeft: 8 }}
                    >
                      {stepStatusLabels[step.status]}
                    </span>
                  </div>
                  <div className="flex gap-8">
                    {step.status === 'pending' && (
                      <button className="btn-secondary btn-sm" onClick={() => handleStepAction(step, 'start')}>
                        开始
                      </button>
                    )}
                    {step.status === 'in_progress' && (
                      <button className="btn-primary btn-sm" onClick={() => handleStepAction(step, 'complete')}>
                        完成
                      </button>
                    )}
                    <button className="btn-ghost btn-sm" onClick={() => openEdit(step)}>编辑</button>
                    <button className="btn-ghost btn-sm text-danger" onClick={() => handleDelete(step.id)}>删除</button>
                  </div>
                </div>
                <div className="step-meta">
                  技术：{step.technique || '-'} · 工具：{step.tools || '-'} · 阶段：第{step.phase}阶段
                </div>
                {step.description && (
                  <div className="text-sm text-muted mt-8">{step.description}</div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{editingStep ? '编辑步骤' : '添加步骤'}</div>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label>序号</label>
                  <input
                    type="number"
                    value={form.orderIndex}
                    onChange={(e) => setForm({ ...form, orderIndex: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>阶段</label>
                  <input
                    type="number"
                    value={form.phase}
                    onChange={(e) => setForm({ ...form, phase: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>标题 *</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="form-group">
                <label>描述</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>技术</label>
                <input value={form.technique} onChange={(e) => setForm({ ...form, technique: e.target.value })} />
              </div>
              <div className="form-group">
                <label>工具</label>
                <input value={form.tools} onChange={(e) => setForm({ ...form, tools: e.target.value })} />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setShowModal(false)}>取消</button>
                <button className="btn-primary" onClick={handleSave}>保存</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
