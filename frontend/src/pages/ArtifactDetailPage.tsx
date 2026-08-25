import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchArtifact,
  fetchArtifactImages,
  fetchConditionReports,
  updateArtifact,
  uploadArtifactImage,
} from '../api/artifacts';
import { createPlan, fetchPlans } from '../api/plans';
import { fetchReadings } from '../api/environment';
import { fetchAuditLogs, fileUrl } from '../api/misc';
import {
  ARTIFACT_STATUS_COLORS,
  ARTIFACT_STATUS_LABELS,
  CONDITION_LEVEL_COLORS,
  CONDITION_LEVEL_LABELS,
  IMAGE_KIND_COLORS,
  IMAGE_KIND_LABELS,
  IMAGE_KIND_OPTIONS,
  PLAN_STATUS_COLORS,
  PLAN_STATUS_LABELS,
} from '../constants';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { fmtDate, fmtTime } from '../utils';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import type { ImageKind } from '../api/types';

const TABS = ['影像', '状况评估', '修复计划', '环境记录', '动态'] as const;

export default function ArtifactDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<(typeof TABS)[number]>('影像');
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', category: '', period: '', material: '', location: '', description: '' });
  const [editError, setEditError] = useState('');

  const artifactQuery = useQuery({
    queryKey: ['artifact', id],
    queryFn: () => fetchArtifact(id),
    enabled: !!id,
  });

  const imagesQuery = useQuery({
    queryKey: ['artifact-images', id],
    queryFn: () => fetchArtifactImages(id),
    enabled: !!id && tab === '影像',
  });

  const reportsQuery = useQuery({
    queryKey: ['condition-reports', id],
    queryFn: () => fetchConditionReports(id),
    enabled: !!id && tab === '状况评估',
  });

  const plansQuery = useQuery({
    queryKey: ['plans', 'by-artifact', id],
    queryFn: () => fetchPlans({ artifactId: id }),
    enabled: !!id && tab === '修复计划',
  });

  const readingsQuery = useQuery({
    queryKey: ['environment', 'by-artifact', id],
    queryFn: () => fetchReadings({ artifactId: id, limit: 50 }),
    enabled: !!id && tab === '环境记录',
  });

  const auditQuery = useQuery({
    queryKey: ['audit', 'artifact', id],
    queryFn: () => fetchAuditLogs({ entityType: 'Artifact', entityId: id, limit: 100 }),
    enabled: !!id && tab === '动态',
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateArtifact(id, {
        name: editForm.name.trim(),
        category: editForm.category.trim() || undefined,
        period: editForm.period.trim() || undefined,
        material: editForm.material.trim() || undefined,
        location: editForm.location.trim() || undefined,
        description: editForm.description.trim() || undefined,
      }),
    onSuccess: () => {
      toast('藏品档案已更新', 'success');
      setEditOpen(false);
      queryClient.invalidateQueries({ queryKey: ['artifact', id] });
    },
    onError: (e) => setEditError(e instanceof Error ? e.message : '保存失败'),
  });

  const artifact = artifactQuery.data;

  const openEdit = () => {
    if (!artifact) return;
    setEditForm({
      name: artifact.name ?? '',
      category: artifact.category ?? '',
      period: artifact.period ?? '',
      material: artifact.material ?? '',
      location: artifact.location ?? '',
      description: artifact.description ?? '',
    });
    setEditError('');
    setEditOpen(true);
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      setEditError('名称为必填项');
      return;
    }
    updateMutation.mutate();
  };

  if (artifactQuery.isLoading) return <div className="loading">加载中…</div>;
  if (artifactQuery.isError || !artifact) {
    return (
      <div className="form-error">
        {artifactQuery.error instanceof Error ? artifactQuery.error.message : '藏品不存在'}
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="profile-header">
          <div>
            <div className="profile-title">
              {artifact.name}
              <StatusBadge
                label={ARTIFACT_STATUS_LABELS[artifact.status] ?? artifact.status}
                color={ARTIFACT_STATUS_COLORS[artifact.status] ?? 'gray'}
              />
            </div>
            <div className="profile-code mt-8">编号 {artifact.accessionNo}</div>
          </div>
          <div className="btn-row">
            {hasRole('REGISTRAR') && (
              <button className="btn btn-sm" onClick={openEdit}>
                编辑档案
              </button>
            )}
            <button className="btn btn-sm btn-ghost" onClick={() => navigate('/')}>
              返回总览
            </button>
          </div>
        </div>
        <div className="profile-grid">
          <div className="profile-field">
            <div className="k">年代</div>
            <div className="v">{artifact.period || '—'}</div>
          </div>
          <div className="profile-field">
            <div className="k">材质</div>
            <div className="v">{artifact.material || '—'}</div>
          </div>
          <div className="profile-field">
            <div className="k">类别</div>
            <div className="v">{artifact.category || '—'}</div>
          </div>
          <div className="profile-field">
            <div className="k">存放位置</div>
            <div className="v">{artifact.location || '—'}</div>
          </div>
          <div className="profile-field" style={{ gridColumn: '1 / -1' }}>
            <div className="k">描述</div>
            <div className="v">{artifact.description || '—'}</div>
          </div>
          {artifact.latestConditionReport && (
            <div className="profile-field" style={{ gridColumn: '1 / -1' }}>
              <div className="k">最近状况评估</div>
              <div className="v">
                <StatusBadge
                  label={CONDITION_LEVEL_LABELS[artifact.latestConditionReport.conditionLevel]}
                  color={CONDITION_LEVEL_COLORS[artifact.latestConditionReport.conditionLevel]}
                />{' '}
                <span className="text-soft text-sm">{fmtTime(artifact.latestConditionReport.createdAt)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === '影像' && <ImagesTab artifactId={id} query={imagesQuery} />}
      {tab === '状况评估' && <ReportsTab artifactId={id} query={reportsQuery} />}
      {tab === '修复计划' && <PlansTab artifactId={id} query={plansQuery} />}
      {tab === '环境记录' && <ReadingsTab query={readingsQuery} />}
      {tab === '动态' && <AuditTab query={auditQuery} />}

      <Modal open={editOpen} title="编辑藏品档案" onClose={() => setEditOpen(false)} width={620}>
        <form onSubmit={handleEditSubmit}>
          {editError && <div className="form-error">{editError}</div>}
          <div className="form-grid">
            <div className="form-item">
              <label>名称 *</label>
              <input
                className="input"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>类别</label>
              <input
                className="input"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>年代</label>
              <input
                className="input"
                value={editForm.period}
                onChange={(e) => setEditForm({ ...editForm, period: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>材质</label>
              <input
                className="input"
                value={editForm.material}
                onChange={(e) => setEditForm({ ...editForm, material: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>位置</label>
              <input
                className="input"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
              />
            </div>
          </div>
          <div className="form-item">
            <label>描述</label>
            <textarea
              className="textarea"
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setEditOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

type QueryResult<T> = {
  data?: T;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
};

function QueryStatus({ query, empty, children }: { query: QueryResult<unknown>; empty: string; children: React.ReactNode }) {
  if (query.isLoading) return <div className="loading">加载中…</div>;
  if (query.isError)
    return <div className="form-error">{query.error instanceof Error ? query.error.message : '加载失败'}</div>;
  const data = query.data as unknown[];
  if (!data || data.length === 0) return <EmptyState text={empty} />;
  return <>{children}</>;
}

function ImagesTab({ artifactId, query }: { artifactId: string; query: QueryResult<import('../api/types').InspectionImage[]> }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<ImageKind>('INSPECTION');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const uploadMutation = useMutation({
    mutationFn: () => uploadArtifactImage(artifactId, file!, kind, note.trim() || undefined),
    onSuccess: () => {
      toast('影像上传成功', 'success');
      setUploadOpen(false);
      setFile(null);
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['artifact-images', artifactId] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : '上传失败'),
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('请选择影像文件');
      return;
    }
    setError('');
    uploadMutation.mutate();
  };

  return (
    <div className="card">
      <div className="card-title">
        藏品影像
        <button className="btn btn-ochre btn-sm" onClick={() => setUploadOpen(true)}>
          ＋ 上传影像
        </button>
      </div>
      <QueryStatus query={query} empty="暂无影像资料">
        <div className="image-grid">
          {(query.data ?? []).map((img) => (
            <div key={img.id} className="image-card">
              <a href={fileUrl(img.objectKey)} target="_blank" rel="noreferrer">
                <img src={fileUrl(img.objectKey)} alt={img.note || '藏品影像'} />
              </a>
              <div className="meta">
                <StatusBadge
                  label={IMAGE_KIND_LABELS[img.kind] ?? img.kind}
                  color={IMAGE_KIND_COLORS[img.kind] ?? 'gray'}
                />
                {img.note && <span>{img.note}</span>}
                <span>{fmtTime(img.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      </QueryStatus>

      <Modal open={uploadOpen} title="上传影像" onClose={() => setUploadOpen(false)}>
        <form onSubmit={handleUpload}>
          {error && <div className="form-error">{error}</div>}
          <div className="form-item">
            <label>影像文件 *</label>
            <input
              className="input"
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="form-item">
            <label>影像类别</label>
            <select className="select" value={kind} onChange={(e) => setKind(e.target.value as ImageKind)}>
              {IMAGE_KIND_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {IMAGE_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-item">
            <label>备注</label>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="选填" />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setUploadOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={uploadMutation.isPending}>
              {uploadMutation.isPending ? '上传中…' : '上传'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ReportsTab({ artifactId, query }: { artifactId: string; query: QueryResult<import('../api/types').ConditionReport[]> }) {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="card">
      <div className="card-title">
        状况评估记录
        {hasRole('RESTORER') && (
          <button className="btn btn-ochre btn-sm" onClick={() => navigate(`/artifacts/${artifactId}/assessments/new`)}>
            ＋ 新建评估
          </button>
        )}
      </div>
      <QueryStatus query={query} empty="暂无状况评估记录">
        <div className="timeline">
          {(query.data ?? []).map((r) => (
            <div key={r.id} className="timeline-item">
              <div className="timeline-head">
                <StatusBadge label={CONDITION_LEVEL_LABELS[r.conditionLevel]} color={CONDITION_LEVEL_COLORS[r.conditionLevel]} />
                <span className="timeline-title">{r.authorName || '修复师'}</span>
                <span className="timeline-time">{fmtTime(r.createdAt)}</span>
              </div>
              <div className="timeline-body">
                <div className="kv">
                  <span className="k">发现</span>
                  {r.findings}
                </div>
                {r.recommendations && (
                  <div className="kv">
                    <span className="k">建议</span>
                    {r.recommendations}
                  </div>
                )}
                {r.imageKeys && r.imageKeys.length > 0 && (
                  <div className="thumb-row">
                    {r.imageKeys.map((key) => (
                      <a key={key} href={fileUrl(key)} target="_blank" rel="noreferrer">
                        <img src={fileUrl(key)} alt="评估影像" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </QueryStatus>
    </div>
  );
}

function PlansTab({ artifactId, query }: { artifactId: string; query: QueryResult<import('../api/types').PlanSummary[]> }) {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [error, setError] = useState('');

  const createMutation = useMutation({
    mutationFn: () => createPlan({ artifactId, title: title.trim(), objective: objective.trim() }),
    onSuccess: (plan) => {
      toast('修复计划已创建', 'success');
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['plans', 'by-artifact', artifactId] });
      navigate(`/plans/${plan.id}/edit`);
    },
    onError: (e) => setError(e instanceof Error ? e.message : '创建失败'),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !objective.trim()) {
      setError('标题与修复目标为必填项');
      return;
    }
    setError('');
    createMutation.mutate();
  };

  return (
    <div className="card">
      <div className="card-title">
        修复计划
        {hasRole('RESTORER') && (
          <button className="btn btn-ochre btn-sm" onClick={() => setOpen(true)}>
            ＋ 新建计划
          </button>
        )}
      </div>
      <QueryStatus query={query} empty="暂无修复计划">
        <table className="table">
          <thead>
            <tr>
              <th>版本</th>
              <th>标题</th>
              <th>状态</th>
              <th>创建人</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {(query.data ?? []).map((p) => (
              <tr key={p.id} className="clickable" onClick={() => navigate(`/plans/${p.id}/edit`)}>
                <td>V{p.version}</td>
                <td>{p.title}</td>
                <td>
                  <StatusBadge label={PLAN_STATUS_LABELS[p.status]} color={PLAN_STATUS_COLORS[p.status]} />
                </td>
                <td>{p.createdByName || '—'}</td>
                <td>{fmtTime(p.createdAt)}</td>
                <td>
                  <button
                    className="btn btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/plans/${p.id}/edit`);
                    }}
                  >
                    进入
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </QueryStatus>

      <Modal open={open} title="新建修复计划" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreate}>
          {error && <div className="form-error">{error}</div>}
          <div className="form-item">
            <label>计划标题 *</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="如：整体除尘与补缺修复" />
          </div>
          <div className="form-item">
            <label>修复目标 *</label>
            <textarea
              className="textarea"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="修复后预期达到的保护状态与目标"
            />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={createMutation.isPending}>
              {createMutation.isPending ? '创建中…' : '创建计划'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ReadingsTab({ query }: { query: QueryResult<import('../api/types').EnvironmentReading[]> }) {
  return (
    <div className="card">
      <div className="card-title">环境观测记录</div>
      <QueryStatus query={query} empty="暂无环境观测记录">
        <table className="table">
          <thead>
            <tr>
              <th>时间</th>
              <th>位置</th>
              <th>温度(℃)</th>
              <th>湿度(%)</th>
              <th>光照(lux)</th>
              <th>观测人</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            {(query.data ?? []).map((r) => (
              <tr key={r.id}>
                <td>{fmtTime(r.observedAt)}</td>
                <td>{r.location}</td>
                <td>{r.temperature ?? '—'}</td>
                <td>{r.humidity ?? '—'}</td>
                <td>{r.lightLux ?? '—'}</td>
                <td>{r.observedByName || '—'}</td>
                <td>{r.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </QueryStatus>
    </div>
  );
}

function AuditTab({ query }: { query: QueryResult<import('../api/types').AuditLog[]> }) {
  return (
    <div className="card">
      <div className="card-title">操作动态</div>
      <QueryStatus query={query} empty="暂无操作动态">
        <div className="timeline">
          {(query.data ?? []).map((log) => (
            <div key={log.id} className="timeline-item">
              <div className="timeline-head">
                <span className="timeline-title">{log.action}</span>
                <span className="timeline-time">{fmtTime(log.createdAt)}</span>
                {log.actorName && <span className="timeline-time">操作人：{log.actorName}</span>}
              </div>
              {log.detail && <div className="timeline-body">{JSON.stringify(log.detail)}</div>}
            </div>
          ))}
        </div>
      </QueryStatus>
    </div>
  );
}
