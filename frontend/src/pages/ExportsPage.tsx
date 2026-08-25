import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchArtifacts } from '../api/artifacts';
import { fetchPlans } from '../api/plans';
import { createEvidenceExport, evidenceDownloadUrl, fetchEvidenceExports } from '../api/misc';
import { useToast } from '../hooks/useToast';
import { fmtTime } from '../utils';
import EmptyState from '../components/EmptyState';

export default function ExportsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [artifactId, setArtifactId] = useState('');
  const [planId, setPlanId] = useState('');
  const [error, setError] = useState('');

  const artifactsQuery = useQuery({
    queryKey: ['artifacts', 'all-for-export'],
    queryFn: () => fetchArtifacts({ page: 1, pageSize: 200 }),
  });

  const plansQuery = useQuery({
    queryKey: ['plans', 'by-artifact', artifactId],
    queryFn: () => fetchPlans({ artifactId }),
    enabled: !!artifactId,
  });

  const exportsQuery = useQuery({
    queryKey: ['evidence-exports', artifactId],
    queryFn: () => fetchEvidenceExports(artifactId || undefined),
  });

  const exportMutation = useMutation({
    mutationFn: () => createEvidenceExport({ artifactId, planId: planId || undefined }),
    onSuccess: () => {
      toast('证据包已生成，可在下方记录中下载', 'success');
      queryClient.invalidateQueries({ queryKey: ['evidence-exports'] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : '生成失败'),
  });

  const handleGenerate = () => {
    if (!artifactId) {
      setError('请先选择藏品');
      return;
    }
    setError('');
    exportMutation.mutate();
  };

  const records = exportsQuery.data ?? [];

  return (
    <div>
      <h1 className="page-title">证据导出</h1>
      <p className="page-desc">按藏品归集影像、评估、计划、审批与环境证据，一键生成证据包</p>

      <div className="card">
        <div className="card-title">生成证据包</div>
        {error && <div className="form-error">{error}</div>}
        <div className="filter-bar">
          <div className="form-item" style={{ minWidth: 240 }}>
            <label>选择藏品 *</label>
            <select
              className="select"
              value={artifactId}
              onChange={(e) => {
                setArtifactId(e.target.value);
                setPlanId('');
              }}
            >
              <option value="">请选择藏品</option>
              {(artifactsQuery.data?.items ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}（{a.accessionNo}）
                </option>
              ))}
            </select>
          </div>
          <div className="form-item" style={{ minWidth: 240 }}>
            <label>关联计划</label>
            <select
              className="select"
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              disabled={!artifactId}
            >
              <option value="">全部计划</option>
              {(plansQuery.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  V{p.version} · {p.title}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-ochre" onClick={handleGenerate} disabled={exportMutation.isPending}>
            {exportMutation.isPending ? '生成中…' : '生成证据包'}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          导出记录
          <span className="extra text-soft">{artifactId ? '当前藏品的导出记录' : '全部导出记录'}</span>
        </div>
        {exportsQuery.isLoading ? (
          <div className="loading">加载中…</div>
        ) : exportsQuery.isError ? (
          <div className="form-error">
            {exportsQuery.error instanceof Error ? exportsQuery.error.message : '加载失败'}
          </div>
        ) : records.length === 0 ? (
          <EmptyState text="暂无导出记录" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>生成时间</th>
                <th>藏品</th>
                <th>计划</th>
                <th>生成人</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>{fmtTime(r.createdAt)}</td>
                  <td>{r.artifactName || '—'}</td>
                  <td>{r.planTitle || '全部计划'}</td>
                  <td>{r.requestedByName || '—'}</td>
                  <td>
                    <a className="btn btn-sm btn-primary" href={evidenceDownloadUrl(r.id)} target="_blank" rel="noreferrer">
                      下载
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
