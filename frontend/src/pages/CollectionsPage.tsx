import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collectionsApi } from '../api';
import type { Collection, CollectionStatus, PaginatedResult } from '../types';

const statusLabels: Record<CollectionStatus, string> = {
  active: '在库',
  under_restoration: '修复中',
  completed: '已完成',
  archived: '已归档',
};

const statusBadgeClass: Record<CollectionStatus, string> = {
  active: 'badge-info',
  under_restoration: 'badge-warning',
  completed: 'badge-success',
  archived: 'badge-default',
};

const statusOptions: { value: '' | CollectionStatus; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'active', label: '在库' },
  { value: 'under_restoration', label: '修复中' },
  { value: 'completed', label: '已完成' },
  { value: 'archived', label: '已归档' },
];

const emptyForm: Partial<Collection> = {
  accessionNumber: '',
  title: '',
  dynasty: '',
  category: '',
  material: '',
  dimensions: '',
  location: '',
  description: '',
  acquisitionDate: '',
};

const PAGE_LIMIT = 10;

export default function CollectionsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Collection[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [keywordInput, setKeywordInput] = useState('');
  const [statusInput, setStatusInput] = useState<'' | CollectionStatus>('');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | CollectionStatus>('');
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Partial<Collection>>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    collectionsApi
      .list({
        page,
        limit: PAGE_LIMIT,
        keyword: keyword || undefined,
        status: statusFilter || undefined,
      })
      .then((res: PaginatedResult<Collection>) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .catch((err) => {
        console.error('加载藏品列表失败', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, keyword, statusFilter, reloadKey]);

  const handleSearch = () => {
    setPage(1);
    setKeyword(keywordInput.trim());
    setStatusFilter(statusInput);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch();
  };

  const handleRowClick = (id: string) => {
    navigate(`/collections/${id}`);
  };

  const openModal = () => {
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
  };

  const handleFormChange = (field: keyof Collection, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.accessionNumber?.trim() || !form.title?.trim()) {
      setFormError('登记号和标题为必填项');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await collectionsApi.create(form);
      setModalOpen(false);
      setPage(1);
      setReloadKey((k) => k + 1);
    } catch (err: any) {
      setFormError(err.response?.data?.message || '创建藏品失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const goPrev = () => {
    if (page > 1) setPage(page - 1);
  };

  const goNext = () => {
    if (page < totalPages) setPage(page + 1);
  };

  return (
    <div>
      <div className="flex-between" style={{ marginBottom: 20 }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h1 className="page-title">藏品档案</h1>
          <p className="page-subtitle">馆藏文物基础信息与修复记录</p>
        </div>
        <button className="btn-primary" onClick={openModal}>
          + 新建藏品
        </button>
      </div>

      <div className="card">
        <div className="search-bar" style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="搜索登记号、标题、朝代、类别..."
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          <select
            value={statusInput}
            onChange={(e) => setStatusInput(e.target.value as '' | CollectionStatus)}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button className="btn-primary" onClick={handleSearch}>
            搜索
          </button>
          {(keyword || statusFilter) && (
            <button
              className="btn-secondary"
              onClick={() => {
                setKeywordInput('');
                setStatusInput('');
                setKeyword('');
                setStatusFilter('');
                setPage(1);
              }}
            >
              重置
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>登记号</th>
                <th>标题</th>
                <th>朝代</th>
                <th>类别</th>
                <th>材质</th>
                <th>状态</th>
                <th>位置</th>
                <th style={{ width: 100 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="loading">
                      <div className="spinner" />
                      <span>加载中...</span>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      <div className="empty-state-icon">🏛️</div>
                      <div>暂无藏品数据</div>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => handleRowClick(item.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td style={{ fontWeight: 600 }}>{item.accessionNumber}</td>
                    <td>{item.title}</td>
                    <td>{item.dynasty || '-'}</td>
                    <td>{item.category || '-'}</td>
                    <td>{item.material || '-'}</td>
                    <td>
                      <span className={`badge ${statusBadgeClass[item.status]}`}>
                        {statusLabels[item.status]}
                      </span>
                    </td>
                    <td>{item.location || '-'}</td>
                    <td>
                      <button
                        className="btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRowClick(item.id);
                        }}
                      >
                        查看详情
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && totalPages > 0 && (
          <div className="pagination">
            <button
              className="btn-secondary btn-sm"
              onClick={goPrev}
              disabled={page <= 1}
            >
              上一页
            </button>
            <span className="pagination-info">
              第 {page} / {totalPages} 页，共 {total} 条
            </span>
            <button
              className="btn-secondary btn-sm"
              onClick={goNext}
              disabled={page >= totalPages}
            >
              下一页
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">新建藏品</div>
              <button className="modal-close" onClick={closeModal}>
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {formError && (
                  <div className="text-danger text-sm" style={{ marginBottom: 16 }}>
                    {formError}
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group">
                    <label>登记号 *</label>
                    <input
                      type="text"
                      value={form.accessionNumber || ''}
                      onChange={(e) => handleFormChange('accessionNumber', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>标题 *</label>
                    <input
                      type="text"
                      value={form.title || ''}
                      onChange={(e) => handleFormChange('title', e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>朝代</label>
                    <input
                      type="text"
                      value={form.dynasty || ''}
                      onChange={(e) => handleFormChange('dynasty', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>类别</label>
                    <input
                      type="text"
                      value={form.category || ''}
                      onChange={(e) => handleFormChange('category', e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>材质</label>
                    <input
                      type="text"
                      value={form.material || ''}
                      onChange={(e) => handleFormChange('material', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>尺寸</label>
                    <input
                      type="text"
                      value={form.dimensions || ''}
                      onChange={(e) => handleFormChange('dimensions', e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>位置</label>
                    <input
                      type="text"
                      value={form.location || ''}
                      onChange={(e) => handleFormChange('location', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>入藏日期</label>
                    <input
                      type="date"
                      value={form.acquisitionDate || ''}
                      onChange={(e) => handleFormChange('acquisitionDate', e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>描述</label>
                  <textarea
                    value={form.description || ''}
                    onChange={(e) => handleFormChange('description', e.target.value)}
                    rows={4}
                  />
                </div>
              </div>
              <div className="form-actions" style={{ padding: '16px 20px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeModal}
                  disabled={submitting}
                >
                  取消
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? '创建中...' : '创建'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
