import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { plansApi, collectionsApi, evidenceApi } from '../api';
import { useAuthStore } from '../store/auth';
import type { RestorationPlan, Collection, PlanStatus } from '../types';
import { planStatusLabels } from './plan/constants';
import PlanInfoTab from './plan/PlanInfoTab';
import StepsTab from './plan/StepsTab';
import ApprovalsTab from './plan/ApprovalsTab';
import LogsTab from './plan/LogsTab';
import MaterialsTab from './plan/MaterialsTab';
import AuditTab from './plan/AuditTab';

type TabKey = 'info' | 'steps' | 'approvals' | 'logs' | 'materials' | 'audit';

export default function PlanEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isNew = id === 'new';
  const collectionIdParam = searchParams.get('collectionId') || undefined;

  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<RestorationPlan | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('info');
  const [error, setError] = useState('');

  const [collections, setCollections] = useState<Collection[]>([]);
  const [newPlanForm, setNewPlanForm] = useState({
    collectionId: collectionIdParam || '',
    title: '', summary: '', objective: '',
    riskAssessment: '', expectedOutcome: '', expectedEndDate: '',
  });
  const [creating, setCreating] = useState(false);

  const loadPlan = useCallback(async (planId: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await plansApi.get(planId);
      setPlan(data);
    } catch (err: any) {
      setError(err.response?.data?.message || '加载计划失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isNew) {
      collectionsApi.list({ limit: 100 }).then((res) => setCollections(res.items)).catch(() => {});
    } else if (id) {
      loadPlan(id);
    }
  }, [id, isNew, loadPlan]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanForm.collectionId || !newPlanForm.title) return;
    setCreating(true);
    try {
      const created = await plansApi.create({
        collectionId: newPlanForm.collectionId,
        title: newPlanForm.title,
        summary: newPlanForm.summary,
        objective: newPlanForm.objective,
        riskAssessment: newPlanForm.riskAssessment,
        expectedOutcome: newPlanForm.expectedOutcome,
        expectedEndDate: newPlanForm.expectedEndDate || undefined,
      });
      navigate(`/plans/${created.id}`);
    } catch (err: any) {
      setError(err.response?.data?.message || '创建计划失败');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusAction = async (action: 'submit' | 'start' | 'complete' | 'resubmit') => {
    if (!plan) return;
    try {
      if (action === 'submit') {
        const updated = await plansApi.submit(plan.id);
        setPlan(updated);
      } else if (action === 'start') {
        await plansApi.start(plan.id);
        await loadPlan(plan.id);
      } else if (action === 'complete') {
        await plansApi.complete(plan.id);
        await loadPlan(plan.id);
      } else if (action === 'resubmit') {
        const newPlan = await plansApi.resubmit(plan.id);
        navigate(`/plans/${newPlan.id}`, { replace: true });
        return;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || '操作失败');
    }
  };

  if (isNew) {
    return <NewPlanForm
      collections={collections}
      form={newPlanForm}
      setForm={setNewPlanForm}
      creating={creating}
      error={error}
      onSubmit={handleCreate}
      onCancel={() => navigate(-1)}
    />;
  }

  if (loading) {
    return <div className="loading"><div className="spinner" />加载中...</div>;
  }

  if (!plan) {
    return <div className="empty-state">计划不存在或加载失败</div>;
  }

  const canReview = !!user?.roles.some((r) =>
    ['collection_manager', 'committee_member', 'admin'].includes(r)
  );

  const tabs: [TabKey, string][] = [
    ['info', '计划信息'], ['steps', '修复步骤'], ['approvals', '审批记录'],
    ['logs', '操作日志'], ['materials', '材料使用'], ['audit', '审计追踪'],
  ];

  return (
    <div>
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/collections">藏品档案</Link>
          <span>/</span>
          {plan.collection && <Link to={`/collections/${plan.collectionId}`}>{plan.collection.title}</Link>}
          <span>/</span>
          <span>修复计划 v{plan.version}</span>
        </div>
        <div className="flex-between mt-8">
          <div>
            <h1 className="page-title" style={{ display: 'inline', marginRight: 12 }}>{plan.title}</h1>
            <span className={`badge status-${plan.status}`}>{planStatusLabels[plan.status as PlanStatus]}</span>
            <span className="badge badge-default" style={{ marginLeft: 8 }}>v{plan.version}</span>
          </div>
          <div className="flex gap-8">
            <a href={evidenceApi.planExportUrl(plan.id)} className="btn-secondary" target="_blank" rel="noreferrer">
              导出证据
            </a>
            {plan.status === 'draft' && (
              <button className="btn-primary" onClick={() => handleStatusAction('submit')}>提交审批</button>
            )}
            {plan.status === 'revision_required' && (
              <button className="btn-primary" onClick={() => handleStatusAction('resubmit')}>
                创建可编辑新版本
              </button>
            )}
            {plan.status === 'submitted' && (
              <span className="badge badge-info" style={{ padding: '8px 16px' }}>审批中...</span>
            )}
            {plan.status === 'approved' && (
              <button className="btn-primary" onClick={() => handleStatusAction('start')}>开始执行</button>
            )}
            {plan.status === 'in_progress' && (
              <button className="btn-primary" onClick={() => handleStatusAction('complete')}>完成计划</button>
            )}
          </div>
        </div>
        <div className="text-muted text-sm mt-8">
          藏品：{plan.collection ? <Link to={`/collections/${plan.collectionId}`}>{plan.collection.title}</Link> : '-'}
          {' · '}作者：{plan.author?.displayName || '-'}
          {' · '}创建时间：{dayjs(plan.createdAt).format('YYYY-MM-DD HH:mm')}
        </div>
        {error && <div className="text-danger text-sm mt-8">{error}</div>}
      </div>

      <div className="tabs">
        {tabs.map(([key, label]) => (
          <div
            key={key}
            className={`tab ${activeTab === key ? 'active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </div>
        ))}
      </div>

      {activeTab === 'info' && <PlanInfoTab plan={plan} onRefresh={() => loadPlan(plan.id)} setError={setError} />}
      {activeTab === 'steps' && <StepsTab plan={plan} onRefresh={() => loadPlan(plan.id)} setError={setError} />}
      {activeTab === 'approvals' && (
        <ApprovalsTab plan={plan} canReview={canReview} />
      )}
      {activeTab === 'logs' && <LogsTab plan={plan} onRefresh={() => loadPlan(plan.id)} setError={setError} />}
      {activeTab === 'materials' && <MaterialsTab plan={plan} onRefresh={() => loadPlan(plan.id)} setError={setError} />}
      {activeTab === 'audit' && <AuditTab planId={plan.id} />}
    </div>
  );
}

interface NewPlanFormProps {
  collections: Collection[];
  form: {
    collectionId: string; title: string; summary: string; objective: string;
    riskAssessment: string; expectedOutcome: string; expectedEndDate: string;
  };
  setForm: (f: NewPlanFormProps['form']) => void;
  creating: boolean;
  error: string;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

function NewPlanForm({ collections, form, setForm, creating, error, onSubmit, onCancel }: NewPlanFormProps) {
  return (
    <div>
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/collections">藏品档案</Link>
          <span>/</span>
          <span>新建修复计划</span>
        </div>
        <h1 className="page-title mt-8">新建修复计划</h1>
      </div>
      <div className="card">
        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label>所属藏品 *</label>
            <select
              value={form.collectionId}
              onChange={(e) => setForm({ ...form, collectionId: e.target.value })}
              required
            >
              <option value="">请选择藏品</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>{c.title} ({c.accessionNumber})</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>计划标题 *</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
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
              <textarea
                value={form.riskAssessment}
                onChange={(e) => setForm({ ...form, riskAssessment: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>预期成果</label>
              <textarea
                value={form.expectedOutcome}
                onChange={(e) => setForm({ ...form, expectedOutcome: e.target.value })}
              />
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
          {error && <div className="text-danger text-sm mb-16">{error}</div>}
          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onCancel}>取消</button>
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating ? '创建中...' : '创建计划'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
