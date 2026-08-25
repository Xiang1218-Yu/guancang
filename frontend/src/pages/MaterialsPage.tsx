import { Fragment, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createMaterialBatch, fetchMaterialBatch, fetchMaterialBatches } from '../api/materials';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { fmtDate, fmtTime } from '../utils';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';

const EMPTY_FORM = {
  name: '',
  materialType: '',
  batchNo: '',
  supplier: '',
  producedAt: '',
  expiresAt: '',
  note: '',
};

export default function MaterialsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [type, setType] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const batchesQuery = useQuery({
    queryKey: ['material-batches', keyword, type],
    queryFn: () => fetchMaterialBatches({ keyword: keyword || undefined, type: type || undefined }),
  });

  const detailQuery = useQuery({
    queryKey: ['material-batch', expandedId],
    queryFn: () => fetchMaterialBatch(expandedId!),
    enabled: !!expandedId,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createMaterialBatch({
        name: form.name.trim(),
        materialType: form.materialType.trim(),
        batchNo: form.batchNo.trim(),
        supplier: form.supplier.trim() || undefined,
        producedAt: form.producedAt || undefined,
        expiresAt: form.expiresAt || undefined,
        note: form.note.trim() || undefined,
      }),
    onSuccess: () => {
      toast('材料批次已登记', 'success');
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      queryClient.invalidateQueries({ queryKey: ['material-batches'] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : '登记失败'),
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setKeyword(keywordInput.trim());
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.materialType.trim() || !form.batchNo.trim()) {
      setFormError('名称、类型、批次号为必填项');
      return;
    }
    setFormError('');
    createMutation.mutate();
  };

  const materialTypes = Array.from(new Set((batchesQuery.data ?? []).map((b) => b.materialType))).filter(Boolean);

  return (
    <div>
      <h1 className="page-title">材料追溯</h1>
      <p className="page-desc">修复材料批次档案 · 批次 → 计划 → 藏品 全链路追溯</p>

      <div className="card">
        <div className="card-title">
          材料批次
          {hasRole('REGISTRAR') && (
            <button className="btn btn-ochre btn-sm" onClick={() => setCreateOpen(true)}>
              ＋ 登记批次
            </button>
          )}
        </div>

        <form className="filter-bar" onSubmit={handleSearch}>
          <div className="form-item">
            <label>关键词</label>
            <input
              className="input"
              placeholder="名称 / 批次号"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
            />
          </div>
          <div className="form-item">
            <label>类型</label>
            <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">全部类型</option>
              {materialTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-primary" type="submit">
            查询
          </button>
        </form>

        {batchesQuery.isLoading ? (
          <div className="loading">加载中…</div>
        ) : batchesQuery.isError ? (
          <div className="form-error">
            {batchesQuery.error instanceof Error ? batchesQuery.error.message : '加载失败'}
          </div>
        ) : !batchesQuery.data || batchesQuery.data.length === 0 ? (
          <EmptyState text="暂无材料批次" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>名称</th>
                <th>类型</th>
                <th>批次号</th>
                <th>供应商</th>
                <th>生产日期</th>
                <th>失效日期</th>
                <th>登记人</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {batchesQuery.data.map((b) => (
                <Fragment key={b.id}>
                  <tr
                    className="clickable"
                    onClick={() => setExpandedId(expandedId === b.id ? null : b.id)}
                  >
                    <td>{b.name}</td>
                    <td>{b.materialType}</td>
                    <td>{b.batchNo}</td>
                    <td>{b.supplier || '—'}</td>
                    <td>{fmtDate(b.producedAt)}</td>
                    <td>{fmtDate(b.expiresAt)}</td>
                    <td>{b.registeredByName || '—'}</td>
                    <td className="text-soft">{expandedId === b.id ? '▲' : '▼'}</td>
                  </tr>
                  {expandedId === b.id && (
                    <tr className="expand-row">
                      <td colSpan={8}>
                        {detailQuery.isLoading ? (
                          <div className="loading">使用记录加载中…</div>
                        ) : detailQuery.isError ? (
                          <div className="form-error">
                            {detailQuery.error instanceof Error ? detailQuery.error.message : '加载失败'}
                          </div>
                        ) : !detailQuery.data || detailQuery.data.usages.length === 0 ? (
                          <div className="text-soft" style={{ padding: '8px 0' }}>
                            该批次暂无使用记录
                          </div>
                        ) : (
                          <>
                            <div className="form-label" style={{ margin: '6px 0 10px' }}>
                              使用记录（批次 → 计划 → 藏品 追溯链）
                            </div>
                            <table className="table">
                              <thead>
                                <tr>
                                  <th>修复计划</th>
                                  <th>藏品</th>
                                  <th>阶段</th>
                                  <th>用量</th>
                                  <th>单位</th>
                                  <th>时间</th>
                                </tr>
                              </thead>
                              <tbody>
                                {detailQuery.data.usages.map((u, idx) => (
                                  <tr key={idx}>
                                    <td>
                                      <button className="link-btn" onClick={() => navigate(`/plans/${u.planId}/edit`)}>
                                        {u.planTitle}
                                      </button>
                                    </td>
                                    <td>{u.artifactName}</td>
                                    <td>{u.stageName || '—'}</td>
                                    <td>{u.quantity}</td>
                                    <td>{u.unit}</td>
                                    <td>{fmtTime(u.createdAt)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={createOpen} title="登记材料批次" onClose={() => setCreateOpen(false)} width={620}>
        <form onSubmit={handleCreate}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="form-grid">
            <div className="form-item">
              <label>材料名称 *</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-item">
              <label>材料类型 *</label>
              <input
                className="input"
                value={form.materialType}
                onChange={(e) => setForm({ ...form, materialType: e.target.value })}
                placeholder="如：胶粘剂、颜料、纸张"
              />
            </div>
            <div className="form-item">
              <label>批次号 *</label>
              <input
                className="input"
                value={form.batchNo}
                onChange={(e) => setForm({ ...form, batchNo: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>供应商</label>
              <input
                className="input"
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>生产日期</label>
              <input
                className="input"
                type="date"
                value={form.producedAt}
                onChange={(e) => setForm({ ...form, producedAt: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>失效日期</label>
              <input
                className="input"
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              />
            </div>
          </div>
          <div className="form-item">
            <label>备注</label>
            <textarea className="textarea" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={createMutation.isPending}>
              {createMutation.isPending ? '登记中…' : '登记'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
