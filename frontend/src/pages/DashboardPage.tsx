import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createArtifact, fetchArtifacts } from '../api/artifacts';
import { fetchApprovals } from '../api/approvals';
import { fetchPlans } from '../api/plans';
import { fetchReadings } from '../api/environment';
import { ARTIFACT_STATUS_COLORS, ARTIFACT_STATUS_LABELS } from '../constants';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';

const STATUS_FILTER_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'IN_STORAGE', label: '在库' },
  { value: 'UNDER_ASSESSMENT', label: '评估中' },
  { value: 'IN_RESTORATION', label: '修复中' },
  { value: 'RESTORED', label: '已修复' },
];

const EMPTY_FORM = { accessionNo: '', name: '', category: '', period: '', material: '', location: '', description: '' };

export default function DashboardPage() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [keyword, setKeyword] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const artifactsQuery = useQuery({
    queryKey: ['artifacts', keyword, status, page],
    queryFn: () => fetchArtifacts({ keyword: keyword || undefined, status: status || undefined, page, pageSize }),
  });

  const myApprovalsQuery = useQuery({
    queryKey: ['approvals', 'mine-count'],
    queryFn: () => fetchApprovals({ status: 'PENDING', mine: true }),
  });

  const inProgressPlansQuery = useQuery({
    queryKey: ['plans', 'in-progress-count'],
    queryFn: () => fetchPlans({ status: 'IN_PROGRESS' }),
  });

  const readingsQuery = useQuery({
    queryKey: ['environment', 'count'],
    queryFn: () => fetchReadings({ limit: 200 }),
  });

  const createMutation = useMutation({
    mutationFn: createArtifact,
    onSuccess: () => {
      toast('藏品创建成功', 'success');
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      queryClient.invalidateQueries({ queryKey: ['artifacts'] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : '创建失败'),
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setKeyword(keywordInput.trim());
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!form.accessionNo.trim() || !form.name.trim()) {
      setFormError('编号与名称为必填项');
      return;
    }
    setFormError('');
    createMutation.mutate({
      accessionNo: form.accessionNo.trim(),
      name: form.name.trim(),
      category: form.category.trim() || undefined,
      period: form.period.trim() || undefined,
      material: form.material.trim() || undefined,
      location: form.location.trim() || undefined,
      description: form.description.trim() || undefined,
    });
  };

  const data = artifactsQuery.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <div>
      <h1 className="page-title">总览</h1>
      <p className="page-desc">馆藏文物修复工作台 · 藏品档案与修复动态一览</p>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">藏品总数</div>
          <div className="stat-value">{data?.total ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">我的待办审批</div>
          <div className="stat-value">{myApprovalsQuery.data?.length ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">修复中计划</div>
          <div className="stat-value">{inProgressPlansQuery.data?.length ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">环境观测总数</div>
          <div className="stat-value">{readingsQuery.data?.length ?? '—'}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          藏品列表
          {hasRole('REGISTRAR') && (
            <button className="btn btn-ochre btn-sm" onClick={() => setCreateOpen(true)}>
              ＋ 新建藏品
            </button>
          )}
        </div>
        <form className="filter-bar" onSubmit={handleSearch}>
          <div className="form-item">
            <label>关键词</label>
            <input
              className="input"
              placeholder="编号 / 名称"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
            />
          </div>
          <div className="form-item">
            <label>状态</label>
            <select
              className="select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {STATUS_FILTER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-primary" type="submit">
            查询
          </button>
        </form>

        {artifactsQuery.isLoading ? (
          <div className="loading">加载中…</div>
        ) : artifactsQuery.isError ? (
          <div className="form-error">
            {artifactsQuery.error instanceof Error ? artifactsQuery.error.message : '加载失败'}
          </div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState text="暂无符合条件的藏品" />
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>名称</th>
                  <th>年代</th>
                  <th>材质</th>
                  <th>状态</th>
                  <th>位置</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => navigate(`/artifacts/${a.id}`)}>
                    <td className="profile-code">{a.accessionNo}</td>
                    <td>{a.name}</td>
                    <td>{a.period || '—'}</td>
                    <td>{a.material || '—'}</td>
                    <td>
                      <StatusBadge
                        label={ARTIFACT_STATUS_LABELS[a.status] ?? a.status}
                        color={ARTIFACT_STATUS_COLORS[a.status] ?? 'gray'}
                      />
                    </td>
                    <td>{a.location || '—'}</td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/artifacts/${a.id}`);
                        }}
                      >
                        查看
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="btn-row mt-16" style={{ justifyContent: 'flex-end' }}>
              <span className="text-soft text-sm">
                共 {data.total} 条 · 第 {page} / {totalPages} 页
              </span>
              <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                上一页
              </button>
              <button className="btn btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                下一页
              </button>
            </div>
          </>
        )}
      </div>

      <Modal open={createOpen} title="新建藏品" onClose={() => setCreateOpen(false)} width={620}>
        <form onSubmit={handleCreate}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="form-grid">
            <div className="form-item">
              <label>
                编号<span style={{ color: 'var(--red)' }}> *</span>
              </label>
              <input
                className="input"
                value={form.accessionNo}
                onChange={(e) => setForm({ ...form, accessionNo: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>
                名称<span style={{ color: 'var(--red)' }}> *</span>
              </label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-item">
              <label>类别</label>
              <input
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>年代</label>
              <input
                className="input"
                value={form.period}
                onChange={(e) => setForm({ ...form, period: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>材质</label>
              <input
                className="input"
                value={form.material}
                onChange={(e) => setForm({ ...form, material: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>位置</label>
              <input
                className="input"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
          </div>
          <div className="form-item">
            <label>描述</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={createMutation.isPending}>
              {createMutation.isPending ? '提交中…' : '创建'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
