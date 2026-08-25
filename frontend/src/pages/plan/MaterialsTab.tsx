import { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import { materialsApi } from '../../api';
import type { RestorationPlan, MaterialUsage, Material } from '../../types';

interface Props {
  plan: RestorationPlan;
  onRefresh: () => void;
  setError: (s: string) => void;
}

export default function MaterialsTab({ plan, onRefresh, setError }: Props) {
  const [usages, setUsages] = useState<MaterialUsage[]>(plan.materialUsages || []);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    materialId: '', quantity: 0, unit: '', purpose: '', stepId: '',
  });

  useEffect(() => {
    materialsApi.usagesByPlan(plan.id).then(setUsages).catch(() => {});
    materialsApi.list({ limit: 100 }).then((res) => setMaterials(res.items)).catch(() => {});
  }, [plan.id]);

  const handleAdd = async () => {
    if (!form.materialId || !form.quantity) return;
    try {
      await materialsApi.addUsage(form.materialId, {
        planId: plan.id,
        stepId: form.stepId || undefined,
        quantity: form.quantity,
        unit: form.unit || undefined,
        purpose: form.purpose || undefined,
      });
      setShowModal(false);
      setForm({ materialId: '', quantity: 0, unit: '', purpose: '', stepId: '' });
      const updated = await materialsApi.usagesByPlan(plan.id);
      setUsages(updated);
      onRefresh();
    } catch (err: any) {
      setError(err.response?.data?.message || '登记失败');
    }
  };

  const steps = [...(plan.steps || [])].sort((a, b) => a.orderIndex - b.orderIndex);

  return (
    <div>
      <div className="flex-between mb-16">
        <div className="text-muted">共 {usages.length} 条材料使用记录</div>
        <button className="btn-primary btn-sm" onClick={() => setShowModal(true)}>+ 登记材料使用</button>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>材料名称</th><th>批次号</th><th>用量</th><th>用途</th>
              <th>使用时间</th><th>关联步骤</th>
            </tr>
          </thead>
          <tbody>
            {usages.length === 0 ? (
              <tr><td colSpan={6} className="empty-state">暂无材料使用记录</td></tr>
            ) : usages.map((u) => (
              <tr key={u.id}>
                <td>{u.material?.name || '-'}</td>
                <td>{u.material?.batchNumber || '-'}</td>
                <td>{u.quantity} {u.unit || ''}</td>
                <td>{u.purpose || '-'}</td>
                <td>{dayjs(u.usedAt).format('YYYY-MM-DD HH:mm')}</td>
                <td>{u.step?.title || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">登记材料使用</div>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>材料 *</label>
                <select
                  value={form.materialId}
                  onChange={(e) => setForm({ ...form, materialId: e.target.value })}
                >
                  <option value="">请选择材料</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.batchNumber || '无批次'})</option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>用量 *</label>
                  <input
                    type="number"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>单位</label>
                  <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>用途</label>
                <textarea
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>关联步骤</label>
                <select value={form.stepId} onChange={(e) => setForm({ ...form, stepId: e.target.value })}>
                  <option value="">不关联步骤</option>
                  {steps.map((s) => (
                    <option key={s.id} value={s.id}>{s.orderIndex}. {s.title}</option>
                  ))}
                </select>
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
