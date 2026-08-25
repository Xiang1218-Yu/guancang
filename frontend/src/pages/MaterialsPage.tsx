import { useState, useEffect, useCallback } from 'react';
import dayjs from 'dayjs';
import { materialsApi, plansApi } from '../api';
import type { Material, MaterialUsage, RestorationPlan, RestorationStep } from '../types';

const emptyForm: Partial<Material> = {
  name: '', category: '', manufacturer: '', supplier: '',
  batchNumber: '', lotNumber: '', productionDate: '', expiryDate: '',
  currentStock: 0, unit: '', storageLocation: '', composition: '',
  notes: '', safetyDataSheetUrl: '',
};

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [searchKey, setSearchKey] = useState('');
  const [searchCat, setSearchCat] = useState('');
  const [lowStockCount, setLowStockCount] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Material>>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Material | null>(null);
  const [usages, setUsages] = useState<MaterialUsage[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [usageOpen, setUsageOpen] = useState(false);
  const [usageMaterial, setUsageMaterial] = useState<Material | null>(null);
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [steps, setSteps] = useState<RestorationStep[]>([]);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [selectedStep, setSelectedStep] = useState('');
  const [usageQty, setUsageQty] = useState(0);
  const [usagePurpose, setUsagePurpose] = useState('');

  const [traceBatch, setTraceBatch] = useState('');
  const [traceResult, setTraceResult] = useState<any>(null);
  const [traceLoading, setTraceLoading] = useState(false);

  const limit = 10;

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await materialsApi.list({ page, limit, keyword: searchKey, category: searchCat || undefined });
      setMaterials(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setLowStockCount(res.items.filter((m) => m.currentStock < 10).length);
    } finally {
      setLoading(false);
    }
  }, [page, searchKey, searchCat]);

  useEffect(() => { fetchMaterials(); }, [fetchMaterials]);

  const handleSearch = () => {
    setPage(1);
    setSearchKey(keyword);
    setSearchCat(category);
  };

  const openCreate = () => {
    setFormData(emptyForm);
    setEditingId(null);
    setFormOpen(true);
  };

  const openEdit = (m: Material) => {
    setFormData({ ...m });
    setEditingId(m.id);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name?.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await materialsApi.update(editingId, formData);
      } else {
        await materialsApi.create(formData);
      }
      setFormOpen(false);
      fetchMaterials();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: Material) => {
    if (m.usages && m.usages.length > 0) return;
    if (!confirm(`确定删除材料「${m.name}」？`)) return;
    await materialsApi.delete(m.id);
    fetchMaterials();
  };

  const openDetail = async (m: Material) => {
    setDetailId(m.id);
    setDetailLoading(true);
    setDetail(m);
    setUsages([]);
    try {
      const [d, u] = await Promise.all([
        materialsApi.get(m.id),
        materialsApi.getUsages(m.id),
      ]);
      setDetail(d);
      setUsages(u);
    } finally {
      setDetailLoading(false);
    }
  };

  const openUsage = async (m: Material) => {
    setUsageMaterial(m);
    setUsageOpen(true);
    setSelectedPlan('');
    setSelectedStep('');
    setUsageQty(0);
    setUsagePurpose('');
    const res = await plansApi.list({ limit: 100 });
    setPlans(res.items);
    setSteps([]);
  };

  const handlePlanChange = async (planId: string) => {
    setSelectedPlan(planId);
    setSelectedStep('');
    if (!planId) { setSteps([]); return; }
    const plan = await plansApi.get(planId);
    setSteps(plan.steps || []);
  };

  const submitUsage = async () => {
    if (!usageMaterial || !selectedPlan || usageQty <= 0) return;
    await materialsApi.addUsage(usageMaterial.id, {
      planId: selectedPlan,
      stepId: selectedStep || undefined,
      quantity: usageQty,
      unit: usageMaterial.unit,
      purpose: usagePurpose,
    });
    setUsageOpen(false);
    fetchMaterials();
  };

  const handleTrace = async () => {
    if (!traceBatch.trim()) return;
    setTraceLoading(true);
    setTraceResult(null);
    try {
      const res = await materialsApi.trace(traceBatch.trim());
      setTraceResult(res);
    } finally {
      setTraceLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">材料批次追溯</h1>
        <p className="page-subtitle">管理修复材料入库、使用记录与批次追溯</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{total}</div>
          <div className="stat-label">材料总数</div>
        </div>
        <div className="stat-card danger">
          <div className="stat-value">{lowStockCount}</div>
          <div className="stat-label">库存预警（{'<'}10）</div>
        </div>
      </div>

      <div className="card">
        <div className="search-bar">
          <input
            placeholder="搜索材料名称、批次号..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">全部类别</option>
            <option value="粘合剂">粘合剂</option>
            <option value="清洗剂">清洗剂</option>
            <option value="颜料">颜料</option>
            <option value="溶剂">溶剂</option>
            <option value="防护材料">防护材料</option>
            <option value="其他">其他</option>
          </select>
          <button className="btn-primary" onClick={handleSearch}>搜索</button>
          <div style={{ flex: 1 }} />
          <button className="btn-secondary" onClick={() => setUsageOpen(true)}>批次追溯</button>
          <button className="btn-primary" onClick={openCreate}>+ 新材料入库</button>
        </div>

        <div className="search-bar">
          <input
            placeholder="输入批次号进行追溯..."
            value={traceBatch}
            onChange={(e) => setTraceBatch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleTrace()}
          />
          <button className="btn-primary" onClick={handleTrace} disabled={traceLoading}>
            {traceLoading ? '追溯中...' : '批次追溯'}
          </button>
        </div>

        {traceResult && (
          <div className="card" style={{ background: '#f7fafc', marginBottom: 16 }}>
            <div className="card-title">批次追溯结果</div>
            <div className="mt-8">
              {traceResult.material && (
                <p>材料：<strong>{traceResult.material.name}</strong>（{traceResult.material.batchNumber}）</p>
              )}
              {traceResult.usages?.length > 0 ? (
                <table className="table mt-8">
                  <thead>
                    <tr><th>修复计划</th><th>用途</th><th>用量</th><th>使用时间</th></tr>
                  </thead>
                  <tbody>
                    {traceResult.usages.map((u: any) => (
                      <tr key={u.id}>
                        <td>{u.plan?.title || u.planId}</td>
                        <td>{u.purpose || '-'}</td>
                        <td>{u.quantity} {u.unit || ''}</td>
                        <td>{dayjs(u.usedAt).format('YYYY-MM-DD HH:mm')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-muted mt-8">该批次暂无使用记录</p>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="loading"><div className="spinner" />加载中...</div>
        ) : materials.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🧪</div>
            <p>暂无材料记录</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>名称</th><th>类别</th><th>生产商</th><th>供应商</th>
                  <th>批次号</th><th>批号</th><th>生产日期</th><th>有效期</th>
                  <th>库存</th><th>单位</th><th>存储位置</th><th>操作</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <a onClick={() => openDetail(m)} style={{ cursor: 'pointer', fontWeight: 600 }}>{m.name}</a>
                    </td>
                    <td>{m.category || '-'}</td>
                    <td>{m.manufacturer || '-'}</td>
                    <td>{m.supplier || '-'}</td>
                    <td>{m.batchNumber || '-'}</td>
                    <td>{m.lotNumber || '-'}</td>
                    <td>{m.productionDate ? dayjs(m.productionDate).format('YYYY-MM-DD') : '-'}</td>
                    <td>{m.expiryDate ? dayjs(m.expiryDate).format('YYYY-MM-DD') : '-'}</td>
                    <td style={{ color: m.currentStock < 10 ? 'var(--color-danger)' : undefined, fontWeight: m.currentStock < 10 ? 600 : 400 }}>
                      {m.currentStock}
                    </td>
                    <td>{m.unit || '-'}</td>
                    <td>{m.storageLocation || '-'}</td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn-ghost btn-sm" onClick={() => openDetail(m)}>详情</button>
                        <button className="btn-ghost btn-sm" onClick={() => openEdit(m)}>编辑</button>
                        <button
                          className="btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          disabled={(m.usages?.length || 0) > 0}
                          onClick={() => handleDelete(m)}
                        >删除</button>
                        <button className="btn-secondary btn-sm" onClick={() => openUsage(m)}>登记使用</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <span className="pagination-info">共 {total} 条，第 {page}/{totalPages} 页</span>
          <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>上一页</button>
          <button className="btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>下一页</button>
        </div>
      </div>

      {formOpen && (
        <div className="modal-overlay" onClick={() => setFormOpen(false)}>
          <div className="modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{editingId ? '编辑材料' : '新材料入库'}</div>
              <button className="modal-close" onClick={() => setFormOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label>名称 *</label>
                  <input value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>类别</label>
                  <input value={formData.category || ''} onChange={(e) => setFormData({ ...formData, category: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>生产商</label>
                  <input value={formData.manufacturer || ''} onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>供应商</label>
                  <input value={formData.supplier || ''} onChange={(e) => setFormData({ ...formData, supplier: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>批次号</label>
                  <input value={formData.batchNumber || ''} onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>批号</label>
                  <input value={formData.lotNumber || ''} onChange={(e) => setFormData({ ...formData, lotNumber: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>生产日期</label>
                  <input type="date" value={formData.productionDate ? dayjs(formData.productionDate).format('YYYY-MM-DD') : ''} onChange={(e) => setFormData({ ...formData, productionDate: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>有效期</label>
                  <input type="date" value={formData.expiryDate ? dayjs(formData.expiryDate).format('YYYY-MM-DD') : ''} onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>库存数量</label>
                  <input type="number" value={formData.currentStock || 0} onChange={(e) => setFormData({ ...formData, currentStock: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>单位</label>
                  <input value={formData.unit || ''} onChange={(e) => setFormData({ ...formData, unit: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>存储位置</label>
                <input value={formData.storageLocation || ''} onChange={(e) => setFormData({ ...formData, storageLocation: e.target.value })} />
              </div>
              <div className="form-group">
                <label>成分</label>
                <textarea value={formData.composition || ''} onChange={(e) => setFormData({ ...formData, composition: e.target.value })} />
              </div>
              <div className="form-group">
                <label>备注</label>
                <textarea value={formData.notes || ''} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} />
              </div>
              <div className="form-group">
                <label>安全数据表 URL</label>
                <input value={formData.safetyDataSheetUrl || ''} onChange={(e) => setFormData({ ...formData, safetyDataSheetUrl: e.target.value })} />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setFormOpen(false)}>取消</button>
                <button className="btn-primary" onClick={handleSave} disabled={saving || !formData.name?.trim()}>
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {detailId && detail && (
        <div className="modal-overlay" onClick={() => setDetailId(null)}>
          <div className="modal" style={{ maxWidth: 800 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{detail.name}</div>
              <button className="modal-close" onClick={() => setDetailId(null)}>×</button>
            </div>
            <div className="modal-body">
              {detailLoading ? (
                <div className="loading"><div className="spinner" />加载中...</div>
              ) : (
                <>
                  <div className="form-row">
                    <div><label>类别</label><p>{detail.category || '-'}</p></div>
                    <div><label>批次号</label><p>{detail.batchNumber || '-'}</p></div>
                  </div>
                  <div className="form-row">
                    <div><label>生产商</label><p>{detail.manufacturer || '-'}</p></div>
                    <div><label>供应商</label><p>{detail.supplier || '-'}</p></div>
                  </div>
                  <div className="form-row">
                    <div><label>库存</label><p style={{ color: detail.currentStock < 10 ? 'var(--color-danger)' : undefined }}>{detail.currentStock} {detail.unit}</p></div>
                    <div><label>存储位置</label><p>{detail.storageLocation || '-'}</p></div>
                  </div>
                  {detail.composition && (
                    <div className="form-group"><label>成分</label><p>{detail.composition}</p></div>
                  )}
                  {detail.notes && (
                    <div className="form-group"><label>备注</label><p>{detail.notes}</p></div>
                  )}
                  <div className="card-title mt-16">使用记录</div>
                  {usages.length === 0 ? (
                    <p className="text-muted mt-8">暂无使用记录</p>
                  ) : (
                    <table className="table mt-8">
                      <thead>
                        <tr><th>用途</th><th>用量</th><th>关联计划</th><th>关联步骤</th><th>使用时间</th></tr>
                      </thead>
                      <tbody>
                        {usages.map((u) => (
                          <tr key={u.id}>
                            <td>{u.purpose || '-'}</td>
                            <td>{u.quantity} {u.unit || ''}</td>
                            <td>{u.plan?.title || u.planId}</td>
                            <td>{u.step?.title || '-'}</td>
                            <td>{dayjs(u.usedAt).format('YYYY-MM-DD HH:mm')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {usageOpen && usageMaterial && (
        <div className="modal-overlay" onClick={() => setUsageOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">登记使用 - {usageMaterial.name}</div>
              <button className="modal-close" onClick={() => setUsageOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>修复计划</label>
                <select value={selectedPlan} onChange={(e) => handlePlanChange(e.target.value)}>
                  <option value="">请选择计划</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>修复步骤</label>
                <select value={selectedStep} onChange={(e) => setSelectedStep(e.target.value)} disabled={!selectedPlan}>
                  <option value="">请选择步骤（可选）</option>
                  {steps.map((s) => (
                    <option key={s.id} value={s.id}>{s.orderIndex}. {s.title}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>数量</label>
                <input type="number" value={usageQty} onChange={(e) => setUsageQty(Number(e.target.value))} />
              </div>
              <div className="form-group">
                <label>用途</label>
                <textarea value={usagePurpose} onChange={(e) => setUsagePurpose(e.target.value)} />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setUsageOpen(false)}>取消</button>
                <button className="btn-primary" onClick={submitUsage} disabled={!selectedPlan || usageQty <= 0}>确认登记</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
