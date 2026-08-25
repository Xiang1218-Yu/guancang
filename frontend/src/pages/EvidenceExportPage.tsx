import { useState, useEffect, useCallback } from 'react';
import dayjs from 'dayjs';
import { evidenceApi, collectionsApi, plansApi } from '../api';
import type { Collection, RestorationPlan, AuditLog } from '../types';

interface EvidenceSummary {
  basicInfo?: { title?: string; accessionNumber?: string; [k: string]: unknown };
  images?: { count?: number; [k: string]: unknown } | unknown[];
  assessments?: { count?: number; [k: string]: unknown } | unknown[];
  plans?: { count?: number; totalSteps?: number; [k: string]: unknown } | unknown[];
  approvals?: { count?: number; stages?: unknown; [k: string]: unknown } | unknown[];
  auditLogs?: { count?: number; [k: string]: unknown } | unknown[];
  operationLogs?: { count?: number; [k: string]: unknown } | unknown[];
  materialUsages?: { count?: number; [k: string]: unknown } | unknown[];
  environmentObservations?: { count?: number; [k: string]: unknown } | unknown[];
  timeline?: { count?: number; events?: unknown } | unknown[];
  [k: string]: unknown;
}

function objCount(v: unknown): number {
  if (Array.isArray(v)) return v.length;
  if (v && typeof v === 'object' && 'count' in v) return Number((v as Record<string, unknown>).count) || 0;
  return 0;
}

export default function EvidenceExportPage() {
  const [activeTab, setActiveTab] = useState<'collection' | 'plan'>('collection');

  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionKeyword, setCollectionKeyword] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(null);
  const [collectionLoading, setCollectionLoading] = useState(false);

  const [preview, setPreview] = useState<EvidenceSummary | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [downloading, setDownloading] = useState(false);

  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [planFilterCollection, setPlanFilterCollection] = useState('');
  const [planKeyword, setPlanKeyword] = useState('');
  const [plansLoading, setPlansLoading] = useState(false);

  const [planPreview, setPlanPreview] = useState<EvidenceSummary | null>(null);
  const [showPlanPreview, setShowPlanPreview] = useState(false);

  const [auditTrail, setAuditTrail] = useState<AuditLog[]>([]);
  const [auditPlan, setAuditPlan] = useState<RestorationPlan | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);

  const fetchCollections = useCallback(async () => {
    setCollectionLoading(true);
    try {
      const res = await collectionsApi.list({ keyword: collectionKeyword || undefined, limit: 50 });
      setCollections(res.items);
    } finally {
      setCollectionLoading(false);
    }
  }, [collectionKeyword]);

  useEffect(() => { fetchCollections(); }, [fetchCollections]);

  const fetchPlans = useCallback(async () => {
    setPlansLoading(true);
    try {
      const res = await plansApi.list({
        collectionId: planFilterCollection || undefined,
        keyword: planKeyword || undefined,
        limit: 50,
      });
      setPlans(res.items);
    } finally {
      setPlansLoading(false);
    }
  }, [planFilterCollection, planKeyword]);

  useEffect(() => { fetchPlans(); }, [fetchPlans]);

  const selectCollection = async (c: Collection) => {
    setSelectedCollection(c);
    setPreview(null);
    setShowPreview(false);
  };

  const previewCollection = async () => {
    if (!selectedCollection) return;
    setPreviewLoading(true);
    setShowPreview(true);
    try {
      const data = await evidenceApi.collection(selectedCollection.id);
      setPreview(data as EvidenceSummary);
    } finally {
      setPreviewLoading(false);
    }
  };

  const downloadCollection = async () => {
    if (!selectedCollection) return;
    setDownloading(true);
    try {
      const token = localStorage.getItem('token');
      const url = evidenceApi.collectionExportUrl(selectedCollection.id);
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `evidence-collection-${selectedCollection.accessionNumber}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } finally {
      setDownloading(false);
    }
  };

  const previewPlan = async (plan: RestorationPlan) => {
    setShowPlanPreview(true);
    setPlanPreview(null);
    try {
      const data = await evidenceApi.plan(plan.id);
      setPlanPreview(data as EvidenceSummary);
    } catch {
      setPlanPreview(null);
    }
  };

  const downloadPlan = async (plan: RestorationPlan) => {
    setDownloading(true);
    try {
      const token = localStorage.getItem('token');
      const url = evidenceApi.planExportUrl(plan.id);
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `evidence-plan-${plan.id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } finally {
      setDownloading(false);
    }
  };

  const viewAuditTrail = async (plan: RestorationPlan) => {
    setAuditPlan(plan);
    setAuditLoading(true);
    setAuditTrail([]);
    try {
      const data = await evidenceApi.auditTrail(plan.id);
      setAuditTrail(data as AuditLog[]);
    } catch {
      setAuditTrail([]);
    } finally {
      setAuditLoading(false);
    }
  };

  const renderSummary = (s: EvidenceSummary | null, loading: boolean) => {
    if (loading) return <div className="loading"><div className="spinner" />加载预览...</div>;
    if (!s) return <p className="text-muted">点击"预览证据包"查看摘要</p>;

    const imageCount = objCount(s.images);
    const assessmentCount = objCount(s.assessments);
    const planCount = objCount(s.plans);
    const planSteps = (s.plans && typeof s.plans === 'object' && 'totalSteps' in s.plans)
      ? Number((s.plans as Record<string, unknown>).totalSteps) : undefined;
    const approvalCount = objCount(s.approvals);
    const auditCount = objCount(s.auditLogs);
    const opLogCount = objCount(s.operationLogs);
    const matUsageCount = objCount(s.materialUsages);
    const envCount = objCount(s.environmentObservations);
    const timelineCount = Array.isArray(s.timeline) ? s.timeline.length : objCount(s.timeline);

    const stages = (s.approvals && typeof s.approvals === 'object' && 'stages' in s.approvals)
      ? (s.approvals as Record<string, unknown>).stages : undefined;

    return (
      <div>
        {s.basicInfo && (
          <div className="mb-16">
            <div className="card-title" style={{ marginBottom: 8 }}>基本信息</div>
            <div className="form-row">
              <div><label>标题</label><p>{String((s.basicInfo as Record<string, unknown>).title || '-')}</p></div>
              <div><label>登记号</label><p>{String((s.basicInfo as Record<string, unknown>).accessionNumber || '-')}</p></div>
            </div>
          </div>
        )}
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          <div className="stat-card"><div className="stat-value">{imageCount}</div><div className="stat-label">关联影像</div></div>
          <div className="stat-card success"><div className="stat-value">{assessmentCount}</div><div className="stat-label">状况评估</div></div>
          <div className="stat-card"><div className="stat-value">{planCount}</div><div className="stat-label">修复计划{planSteps != null ? `（${planSteps} 步骤）` : ''}</div></div>
          <div className="stat-card purple"><div className="stat-value">{approvalCount}</div><div className="stat-label">审批记录</div></div>
          <div className="stat-card warning"><div className="stat-value">{auditCount}</div><div className="stat-label">审计日志</div></div>
          <div className="stat-card"><div className="stat-value">{opLogCount}</div><div className="stat-label">操作日志</div></div>
          <div className="stat-card success"><div className="stat-value">{matUsageCount}</div><div className="stat-label">材料使用</div></div>
          <div className="stat-card"><div className="stat-value">{envCount}</div><div className="stat-label">环境观测</div></div>
          <div className="stat-card danger"><div className="stat-value">{timelineCount}</div><div className="stat-label">时间线事件</div></div>
        </div>
        {!!stages && (
          <div className="mt-16">
            <div className="card-title" style={{ marginBottom: 8 }}>审批阶段</div>
            <pre style={{ background: '#f7fafc', padding: 12, borderRadius: 4, fontSize: 12, overflowX: 'auto' }}>
              {JSON.stringify(stages, null, 2)}
            </pre>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">证据导出</h1>
        <p className="page-subtitle">
          选择藏品或修复计划导出完整证据包 JSON，包含档案、影像、评估、计划、审批、材料、操作日志、环境观测等全链路数据
        </p>
      </div>

      <div className="tabs">
        <div className={`tab ${activeTab === 'collection' ? 'active' : ''}`} onClick={() => setActiveTab('collection')}>
          按藏品导出
        </div>
        <div className={`tab ${activeTab === 'plan' ? 'active' : ''}`} onClick={() => setActiveTab('plan')}>
          按计划导出
        </div>
      </div>

      {activeTab === 'collection' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">选择藏品</div>
          </div>
          <div className="search-bar">
            <input
              placeholder="搜索藏品名称或登记号..."
              value={collectionKeyword}
              onChange={(e) => setCollectionKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchCollections()}
            />
            <button className="btn-primary" onClick={fetchCollections}>搜索</button>
          </div>

          {collectionLoading ? (
            <div className="loading"><div className="spinner" />加载中...</div>
          ) : (
            <div style={{ maxHeight: 300, overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: 4 }}>
              {collections.map((c) => (
                <div
                  key={c.id}
                  onClick={() => selectCollection(c)}
                  style={{
                    padding: '10px 16px', cursor: 'pointer',
                    background: selectedCollection?.id === c.id ? 'var(--color-info-bg)' : '#fff',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  <strong>{c.title}</strong>
                  <span className="text-muted text-sm" style={{ marginLeft: 12 }}>{c.accessionNumber}</span>
                  <span className={`badge badge-${c.status === 'active' ? 'info' : c.status === 'under_restoration' ? 'warning' : 'default'}`} style={{ marginLeft: 8 }}>
                    {c.status}
                  </span>
                </div>
              ))}
              {collections.length === 0 && <div className="empty-state">未找到藏品</div>}
            </div>
          )}

          {selectedCollection && (
            <div className="mt-16">
              <div className="card-title" style={{ marginBottom: 12 }}>已选藏品</div>
              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
                <div className="stat-card"><div className="stat-value" style={{ fontSize: 16 }}>{selectedCollection.title}</div><div className="stat-label">藏品名称</div></div>
                <div className="stat-card"><div className="stat-value" style={{ fontSize: 16 }}>{selectedCollection.accessionNumber}</div><div className="stat-label">登记号</div></div>
                <div className="stat-card success"><div className="stat-value">{selectedCollection.images?.length || 0}</div><div className="stat-label">影像数量</div></div>
                <div className="stat-card purple"><div className="stat-value">{selectedCollection.assessments?.length || 0}</div><div className="stat-label">评估数量</div></div>
                <div className="stat-card warning"><div className="stat-value">{selectedCollection.plans?.length || 0}</div><div className="stat-label">计划数量</div></div>
                <div className="stat-card danger"><div className="stat-value">{selectedCollection.environmentObservations?.length || 0}</div><div className="stat-label">观测记录</div></div>
              </div>
              <div className="flex gap-8 mt-16">
                <button className="btn-secondary" onClick={previewCollection} disabled={previewLoading}>
                  {previewLoading ? '预览中...' : '预览证据包'}
                </button>
                <button className="btn-primary" onClick={downloadCollection} disabled={downloading}>
                  {downloading ? '下载中...' : '下载证据包'}
                </button>
              </div>
            </div>
          )}

          {showPreview && (
            <div className="card mt-16" style={{ background: '#f7fafc' }}>
              <div className="card-title" style={{ marginBottom: 12 }}>证据包摘要</div>
              {renderSummary(preview, previewLoading)}
            </div>
          )}
        </div>
      )}

      {activeTab === 'plan' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">修复计划列表</div>
          </div>
          <div className="search-bar" style={{ flexWrap: 'wrap' }}>
            <select value={planFilterCollection} onChange={(e) => setPlanFilterCollection(e.target.value)} style={{ maxWidth: 200 }}>
              <option value="">全部藏品</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <input
              placeholder="搜索计划标题..."
              value={planKeyword}
              onChange={(e) => setPlanKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchPlans()}
            />
            <button className="btn-primary" onClick={fetchPlans}>搜索</button>
          </div>

          {plansLoading ? (
            <div className="loading"><div className="spinner" />加载中...</div>
          ) : plans.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">📋</div><p>暂无计划记录</p></div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr><th>标题</th><th>藏品</th><th>版本</th><th>状态</th><th>创建时间</th><th>操作</th></tr>
                </thead>
                <tbody>
                  {plans.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.title}</strong></td>
                      <td>{p.collection?.title || '-'}</td>
                      <td>v{p.version}</td>
                      <td><span className={`badge status-${p.status}`}>{p.status}</span></td>
                      <td>{dayjs(p.createdAt).format('YYYY-MM-DD HH:mm')}</td>
                      <td>
                        <div className="flex gap-8">
                          <button className="btn-ghost btn-sm" onClick={() => previewPlan(p)}>预览</button>
                          <button className="btn-secondary btn-sm" onClick={() => downloadPlan(p)} disabled={downloading}>下载</button>
                          <button className="btn-ghost btn-sm" onClick={() => viewAuditTrail(p)}>审计追踪</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {showPlanPreview && planPreview && (
            <div className="card mt-16" style={{ background: '#f7fafc' }}>
              <div className="card-title" style={{ marginBottom: 12 }}>计划证据包摘要</div>
              {renderSummary(planPreview, false)}
            </div>
          )}
        </div>
      )}

      {auditPlan && (
        <div className="modal-overlay" onClick={() => setAuditPlan(null)}>
          <div className="modal" style={{ maxWidth: 700 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">审计追踪 - {auditPlan.title}</div>
              <button className="modal-close" onClick={() => setAuditPlan(null)}>×</button>
            </div>
            <div className="modal-body">
              {auditLoading ? (
                <div className="loading"><div className="spinner" />加载中...</div>
              ) : auditTrail.length === 0 ? (
                <p className="text-muted">暂无审计记录</p>
              ) : (
                <div className="timeline">
                  {auditTrail.map((log) => (
                    <div key={log.id} className="timeline-item">
                      <div className="timeline-date">{dayjs(log.timestamp).format('YYYY-MM-DD HH:mm:ss')}</div>
                      <div className="timeline-title">{log.action.replace(/_/g, ' ')}</div>
                      <div className="timeline-desc">{log.description}</div>
                      {log.actor && (
                        <div className="text-muted text-sm" style={{ marginTop: 4 }}>操作人：{log.actor.displayName}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
