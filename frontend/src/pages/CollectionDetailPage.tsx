import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { collectionsApi, plansApi, storageApi, evidenceApi, environmentApi } from '../api';
import type {
  Collection, CollectionImage, ConditionAssessment, RestorationPlan,
  EnvironmentObservation, ImageType, DamageSeverity, PlanStatus, CollectionStatus,
} from '../types';

const IMAGE_TYPE_LABELS: Record<ImageType, string> = {
  overview: '全貌', damage: '损伤', detail: '细节', xray: 'X光',
  uv: '紫外', infrared: '红外', during_restoration: '修复中',
  after_restoration: '修复后', other: '其他',
};

const SEVERITY_MAP: Record<DamageSeverity, { label: string; cls: string }> = {
  none: { label: '无', cls: 'badge-success' },
  minor: { label: '轻微', cls: 'badge-info' },
  moderate: { label: '中等', cls: 'badge-warning' },
  severe: { label: '严重', cls: 'badge-danger' },
  critical: { label: '危急', cls: 'badge-danger' },
};

const PLAN_STATUS_MAP: Record<PlanStatus, string> = {
  draft: '草稿', submitted: '已提交', approved: '已批准', rejected: '已拒绝',
  revision_required: '需修改', in_progress: '执行中', completed: '已完成', cancelled: '已取消',
};

const COLLECTION_STATUS_MAP: Record<CollectionStatus, string> = {
  active: '在馆', under_restoration: '修复中', completed: '已完成', archived: '已归档',
};

const TABS = ['基本信息', '检查影像', '状况评估', '修复计划', '环境观测', '证据时间线'] as const;
type TabKey = (typeof TABS)[number];

export default function CollectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [collection, setCollection] = useState<Collection | null>(null);
  const [images, setImages] = useState<CollectionImage[]>([]);
  const [assessments, setAssessments] = useState<ConditionAssessment[]>([]);
  const [plans, setPlans] = useState<RestorationPlan[]>([]);
  const [observations, setObservations] = useState<EnvironmentObservation[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>('基本信息');
  const [loading, setLoading] = useState(true);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showAssessmentModal, setShowAssessmentModal] = useState(false);
  const [showEnvModal, setShowEnvModal] = useState(false);

  const [editForm, setEditForm] = useState<Partial<Collection>>({});
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageType, setImageType] = useState<ImageType>('overview');
  const [imageCaption, setImageCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const [assessmentForm, setAssessmentForm] = useState<Partial<ConditionAssessment>>({
    overallSeverity: 'none',
  });
  const [envForm, setEnvForm] = useState<Partial<EnvironmentObservation>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      collectionsApi.get(id),
      collectionsApi.getImages(id),
      collectionsApi.getAssessments(id),
      plansApi.history(id),
      environmentApi.byCollection(id),
      collectionsApi.timeline(id),
    ])
      .then(([col, imgs, asses, plns, envs, tl]) => {
        setCollection(col);
        setImages(imgs);
        setAssessments(asses);
        setPlans(plns);
        setObservations(envs);
        setTimeline(tl);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const openEditModal = () => {
    if (collection) setEditForm({ ...collection });
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!id || !collection) return;
    setSubmitting(true);
    try {
      const updated = await collectionsApi.update(id, editForm);
      setCollection(updated);
      setShowEditModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadImage = async () => {
    if (!id || !imageFile) return;
    setUploading(true);
    try {
      const res: any = await storageApi.upload(imageFile, imageType, id);
      const img = await collectionsApi.addImage(id, {
        filename: res.filename || imageFile.name,
        originalName: imageFile.name,
        mimeType: imageFile.type,
        size: imageFile.size,
        imageType,
        caption: imageCaption,
        storageKey: res.storageKey,
        url: res.url,
      });
      setImages((prev) => [...prev, img]);
      setShowImageModal(false);
      setImageFile(null);
      setImageCaption('');
      setImageType('overview');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!confirm('确定删除该影像？')) return;
    await collectionsApi.deleteImage(imageId);
    setImages((prev) => prev.filter((i) => i.id !== imageId));
  };

  const handleAddAssessment = async () => {
    if (!id || !assessmentForm.summary) return;
    setSubmitting(true);
    try {
      const a = await collectionsApi.addAssessment(id, assessmentForm);
      setAssessments((prev) => [a, ...prev]);
      setShowAssessmentModal(false);
      setAssessmentForm({ overallSeverity: 'none' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddObservation = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      const o = await environmentApi.create({ ...envForm, collectionId: id });
      setObservations((prev) => [o, ...prev]);
      setShowEnvModal(false);
      setEnvForm({});
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = () => {
    if (!id) return;
    const token = localStorage.getItem('token');
    const url = evidenceApi.collectionExportUrl(id);
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `collection-${id}-evidence.zip`;
        a.click();
        URL.revokeObjectURL(a.href);
      });
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
        加载中...
      </div>
    );
  }

  if (!collection) {
    return <div className="empty-state">未找到藏品信息</div>;
  }

  const infoItems: { label: string; value?: string }[] = [
    { label: '登记号', value: collection.accessionNumber },
    { label: '标题', value: collection.title },
    { label: '朝代', value: collection.dynasty },
    { label: '类别', value: collection.category },
    { label: '材质', value: collection.material },
    { label: '尺寸', value: collection.dimensions },
    { label: '位置', value: collection.location },
    { label: '管理员', value: collection.manager?.displayName },
  ];

  return (
    <div>
      <div className="breadcrumb mb-16">
        <Link to="/collections">藏品档案</Link>
        <span>/</span>
        <span>{collection.title}</span>
      </div>

      <div className="card">
        <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{collection.title}</h2>
            <div className="flex gap-16 text-sm text-muted" style={{ flexWrap: 'wrap' }}>
              {infoItems.map((it) =>
                it.value ? (
                  <span key={it.label}>
                    <strong>{it.label}：</strong>{it.value}
                  </span>
                ) : null
              )}
              <span>
                <strong>状态：</strong>
                <span className={`badge status-${collection.status}`}>
                  {COLLECTION_STATUS_MAP[collection.status]}
                </span>
              </span>
            </div>
          </div>
          <div className="flex gap-8">
            <button className="btn-secondary" onClick={openEditModal}>编辑藏品</button>
            <button className="btn-primary" onClick={() => navigate(`/plans/new?collectionId=${id}`)}>
              新建修复计划
            </button>
            <button className="btn-secondary" onClick={handleExport}>导出证据</button>
          </div>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <div key={t} className={`tab ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>
            {t}
          </div>
        ))}
      </div>

      {activeTab === '基本信息' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">藏品信息</span>
            <button className="btn-sm btn-secondary" onClick={openEditModal}>编辑</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {infoItems.map((it) => (
              <div key={it.label}>
                <div className="text-sm text-muted">{it.label}</div>
                <div style={{ fontWeight: 500 }}>{it.value || '—'}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 16 }}>
            <div className="text-sm text-muted">描述</div>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{collection.description || '暂无描述'}</div>
          </div>
        </div>
      )}

      {activeTab === '检查影像' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">检查影像（{images.length}）</span>
            <button className="btn-primary btn-sm" onClick={() => setShowImageModal(true)}>上传影像</button>
          </div>
          {images.length === 0 ? (
            <div className="empty-state">暂无影像</div>
          ) : (
            <div className="image-grid">
              {images.map((img) => (
                <div key={img.id} className="image-item">
                  <img src={img.url || img.storageKey} alt={img.caption || img.originalName} />
                  <div className="image-caption">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="badge badge-info" style={{ fontSize: 10 }}>
                        {IMAGE_TYPE_LABELS[img.imageType]}
                      </span>
                      <button
                        onClick={() => handleDeleteImage(img.id)}
                        style={{ background: 'none', color: '#fff', padding: 0, fontSize: 11 }}
                      >
                        删除
                      </button>
                    </div>
                    {img.caption && <div style={{ marginTop: 2 }}>{img.caption}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === '状况评估' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">评估历史（{assessments.length}）</span>
            <button className="btn-primary btn-sm" onClick={() => setShowAssessmentModal(true)}>新增评估</button>
          </div>
          {assessments.length === 0 ? (
            <div className="empty-state">暂无评估记录</div>
          ) : (
            <div className="timeline">
              {assessments.map((a) => (
                <div key={a.id} className="timeline-item">
                  <div className="timeline-date">
                    {dayjs(a.assessmentDate).format('YYYY-MM-DD')} · {a.assessor?.displayName || '未知评估人'}
                  </div>
                  <div className="timeline-title">
                    {a.summary}
                    <span className={`badge ${SEVERITY_MAP[a.overallSeverity].cls}`} style={{ marginLeft: 8 }}>
                      {SEVERITY_MAP[a.overallSeverity].label}
                    </span>
                  </div>
                  <div className="timeline-desc">
                    {a.damageDescription && <p><strong>损伤描述：</strong>{a.damageDescription}</p>}
                    {a.structuralCondition && <p><strong>结构状况：</strong>{a.structuralCondition}</p>}
                    {a.surfaceCondition && <p><strong>表面状况：</strong>{a.surfaceCondition}</p>}
                    {a.previousRestorations && <p><strong>过往修复：</strong>{a.previousRestorations}</p>}
                    {a.recommendations && <p><strong>建议：</strong>{a.recommendations}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === '修复计划' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">修复计划（{plans.length}）</span>
            <button className="btn-primary btn-sm" onClick={() => navigate(`/plans/new?collectionId=${id}`)}>
              新建修复计划
            </button>
          </div>
          {plans.length === 0 ? (
            <div className="empty-state">暂无修复计划</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>标题</th>
                  <th>版本</th>
                  <th>状态</th>
                  <th>创建日期</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 500 }}>{p.title}</td>
                    <td>v{p.version}</td>
                    <td><span className={`badge status-${p.status}`}>{PLAN_STATUS_MAP[p.status]}</span></td>
                    <td>{dayjs(p.createdAt).format('YYYY-MM-DD')}</td>
                    <td>
                      <button className="btn-sm btn-ghost" onClick={() => navigate(`/plans/${p.id}`)}>
                        查看
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === '环境观测' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">环境观测（{observations.length}）</span>
            <button className="btn-primary btn-sm" onClick={() => setShowEnvModal(true)}>新增观测</button>
          </div>
          {observations.length === 0 ? (
            <div className="empty-state">暂无环境观测数据</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>观测时间</th>
                    <th>温度(°C)</th>
                    <th>湿度(%)</th>
                    <th>照度(lux)</th>
                    <th>UV</th>
                    <th>位置</th>
                    <th>备注</th>
                  </tr>
                </thead>
                <tbody>
                  {observations.map((o) => (
                    <tr key={o.id}>
                      <td>{dayjs(o.observedAt).format('YYYY-MM-DD HH:mm')}</td>
                      <td>{o.temperature ?? '—'}</td>
                      <td>{o.humidity ?? '—'}</td>
                      <td>{o.luxLevel ?? '—'}</td>
                      <td>{o.uvLevel ?? '—'}</td>
                      <td>{o.observationLocation || '—'}</td>
                      <td>{o.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === '证据时间线' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">证据时间线</span>
          </div>
          {timeline.length === 0 ? (
            <div className="empty-state">暂无时间线记录</div>
          ) : (
            <div className="timeline">
              {timeline.map((item, idx) => (
                <div key={item.id || idx} className="timeline-item">
                  <div className="timeline-date">
                    {dayjs(item.date || item.timestamp || item.createdAt).format('YYYY-MM-DD HH:mm')}
                  </div>
                  <div className="timeline-title">
                    <span className="badge badge-default" style={{ marginRight: 8 }}>
                      {item.type || item.eventType || '记录'}
                    </span>
                    {item.title || item.description}
                  </div>
                  <div className="timeline-desc">
                    {item.description && item.title ? item.description : null}
                    {item.operator && (
                      <span style={{ marginLeft: 8, color: 'var(--color-text-muted)' }}>
                        操作人：{item.operator.displayName || item.operator.username}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">编辑藏品</span>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label>登记号</label>
                  <input
                    value={editForm.accessionNumber || ''}
                    onChange={(e) => setEditForm({ ...editForm, accessionNumber: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>标题</label>
                  <input
                    value={editForm.title || ''}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>朝代</label>
                  <input
                    value={editForm.dynasty || ''}
                    onChange={(e) => setEditForm({ ...editForm, dynasty: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>类别</label>
                  <input
                    value={editForm.category || ''}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>材质</label>
                  <input
                    value={editForm.material || ''}
                    onChange={(e) => setEditForm({ ...editForm, material: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>尺寸</label>
                  <input
                    value={editForm.dimensions || ''}
                    onChange={(e) => setEditForm({ ...editForm, dimensions: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>位置</label>
                  <input
                    value={editForm.location || ''}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>状态</label>
                  <select
                    value={editForm.status || collection.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as CollectionStatus })}
                  >
                    {Object.entries(COLLECTION_STATUS_MAP).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>描述</label>
                <textarea
                  value={editForm.description || ''}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={4}
                />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setShowEditModal(false)}>取消</button>
                <button className="btn-primary" disabled={submitting} onClick={handleSaveEdit}>
                  {submitting ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showImageModal && (
        <div className="modal-overlay" onClick={() => setShowImageModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">上传检查影像</span>
              <button className="modal-close" onClick={() => setShowImageModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>选择文件</label>
                <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
              </div>
              <div className="form-group">
                <label>影像类型</label>
                <select value={imageType} onChange={(e) => setImageType(e.target.value as ImageType)}>
                  {Object.entries(IMAGE_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>说明</label>
                <input value={imageCaption} onChange={(e) => setImageCaption(e.target.value)} placeholder="影像说明（可选）" />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setShowImageModal(false)}>取消</button>
                <button className="btn-primary" disabled={!imageFile || uploading} onClick={handleUploadImage}>
                  {uploading ? '上传中...' : '上传'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAssessmentModal && (
        <div className="modal-overlay" onClick={() => setShowAssessmentModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">新增状况评估</span>
              <button className="modal-close" onClick={() => setShowAssessmentModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>摘要 *</label>
                <input
                  value={assessmentForm.summary || ''}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, summary: e.target.value })}
                  placeholder="评估摘要"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>总体严重程度</label>
                  <select
                    value={assessmentForm.overallSeverity || 'none'}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, overallSeverity: e.target.value as DamageSeverity })}
                  >
                    {Object.entries(SEVERITY_MAP).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>损伤描述</label>
                <textarea
                  value={assessmentForm.damageDescription || ''}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, damageDescription: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>结构状况</label>
                  <textarea
                    value={assessmentForm.structuralCondition || ''}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, structuralCondition: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>表面状况</label>
                  <textarea
                    value={assessmentForm.surfaceCondition || ''}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, surfaceCondition: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>过往修复情况</label>
                <textarea
                  value={assessmentForm.previousRestorations || ''}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, previousRestorations: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>建议</label>
                <textarea
                  value={assessmentForm.recommendations || ''}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, recommendations: e.target.value })}
                />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setShowAssessmentModal(false)}>取消</button>
                <button className="btn-primary" disabled={!assessmentForm.summary || submitting} onClick={handleAddAssessment}>
                  {submitting ? '提交中...' : '提交'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEnvModal && (
        <div className="modal-overlay" onClick={() => setShowEnvModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">新增环境观测</span>
              <button className="modal-close" onClick={() => setShowEnvModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label>温度 (°C)</label>
                  <input
                    type="number"
                    value={envForm.temperature ?? ''}
                    onChange={(e) => setEnvForm({ ...envForm, temperature: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </div>
                <div className="form-group">
                  <label>湿度 (%)</label>
                  <input
                    type="number"
                    value={envForm.humidity ?? ''}
                    onChange={(e) => setEnvForm({ ...envForm, humidity: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>照度 (lux)</label>
                  <input
                    type="number"
                    value={envForm.luxLevel ?? ''}
                    onChange={(e) => setEnvForm({ ...envForm, luxLevel: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </div>
                <div className="form-group">
                  <label>UV 等级</label>
                  <input
                    type="number"
                    value={envForm.uvLevel ?? ''}
                    onChange={(e) => setEnvForm({ ...envForm, uvLevel: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>观测位置</label>
                <input
                  value={envForm.observationLocation || ''}
                  onChange={(e) => setEnvForm({ ...envForm, observationLocation: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>备注</label>
                <textarea
                  value={envForm.notes || ''}
                  onChange={(e) => setEnvForm({ ...envForm, notes: e.target.value })}
                />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setShowEnvModal(false)}>取消</button>
                <button className="btn-primary" disabled={submitting} onClick={handleAddObservation}>
                  {submitting ? '提交中...' : '提交'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
