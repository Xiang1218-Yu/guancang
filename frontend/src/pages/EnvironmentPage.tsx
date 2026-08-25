import { useState, useEffect, useCallback } from 'react';
import dayjs from 'dayjs';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { environmentApi, collectionsApi } from '../api';
import type { EnvironmentObservation, Collection } from '../types';

interface BatchRow {
  collectionId: string;
  temperature: string;
  humidity: string;
  luxLevel: string;
  uvLevel: string;
  airQuality: string;
  observationLocation: string;
  notes: string;
}

const emptyBatch = (): BatchRow => ({
  collectionId: '', temperature: '', humidity: '', luxLevel: '',
  uvLevel: '', airQuality: '', observationLocation: '', notes: '',
});

const emptyForm = {
  collectionId: '', temperature: '', humidity: '', luxLevel: '',
  uvLevel: '', airQuality: '', observationLocation: '', notes: '',
};

export default function EnvironmentPage() {
  const [observations, setObservations] = useState<EnvironmentObservation[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const [filterCollection, setFilterCollection] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [location, setLocation] = useState('');
  const [appliedFilter, setAppliedFilter] = useState({ collectionId: '', startDate: '', endDate: '', location: '' });

  const [avgTemp, setAvgTemp] = useState(0);
  const [avgHumidity, setAvgHumidity] = useState(0);
  const [alertCount, setAlertCount] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [batchOpen, setBatchOpen] = useState(false);
  const [batchRows, setBatchRows] = useState<BatchRow[]>([emptyBatch()]);
  const [batchSaving, setBatchSaving] = useState(false);

  const [chartData, setChartData] = useState<any[]>([]);

  const limit = 10;

  const fetchCollections = useCallback(async () => {
    const res = await collectionsApi.list({ limit: 200 });
    setCollections(res.items);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await environmentApi.list({
        page, limit,
        collectionId: appliedFilter.collectionId || undefined,
        startDate: appliedFilter.startDate || undefined,
        endDate: appliedFilter.endDate || undefined,
        observationLocation: appliedFilter.location || undefined,
      });
      setObservations(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);

      const temps = res.items.map((o) => o.temperature).filter((v): v is number => v != null);
      const hums = res.items.map((o) => o.humidity).filter((v): v is number => v != null);
      setAvgTemp(temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : 0);
      setAvgHumidity(hums.length ? hums.reduce((a, b) => a + b, 0) / hums.length : 0);
      setAlertCount(res.items.filter((o) =>
        (o.temperature != null && (o.temperature < 18 || o.temperature > 25)) ||
        (o.humidity != null && (o.humidity < 45 || o.humidity > 60))
      ).length);

      if (appliedFilter.collectionId) {
        const all = await environmentApi.byCollection(appliedFilter.collectionId);
        setChartData(all.map((o) => ({
          time: dayjs(o.observedAt).format('MM-DD HH:mm'),
          temperature: o.temperature,
          humidity: o.humidity,
        })).reverse());
      } else {
        setChartData([]);
      }
    } finally {
      setLoading(false);
    }
  }, [page, appliedFilter]);

  useEffect(() => { fetchCollections(); }, [fetchCollections]);
  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSearch = () => {
    setPage(1);
    setAppliedFilter({ collectionId: filterCollection, startDate, endDate, location });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除该观测记录？')) return;
    await environmentApi.delete(id);
    fetchData();
  };

  const openCreate = () => {
    setFormData(emptyForm);
    setFormOpen(true);
  };

  const submitForm = async () => {
    if (!formData.collectionId) return;
    setSaving(true);
    try {
      await environmentApi.create({
        collectionId: formData.collectionId,
        temperature: formData.temperature ? Number(formData.temperature) : undefined,
        humidity: formData.humidity ? Number(formData.humidity) : undefined,
        luxLevel: formData.luxLevel ? Number(formData.luxLevel) : undefined,
        uvLevel: formData.uvLevel ? Number(formData.uvLevel) : undefined,
        airQuality: formData.airQuality ? Number(formData.airQuality) : undefined,
        observationLocation: formData.observationLocation,
        notes: formData.notes,
      });
      setFormOpen(false);
      fetchData();
    } finally {
      setSaving(false);
    }
  };

  const addBatchRow = () => setBatchRows([...batchRows, emptyBatch()]);
  const updateBatchRow = (idx: number, field: keyof BatchRow, value: string) => {
    const rows = [...batchRows];
    rows[idx] = { ...rows[idx], [field]: value };
    setBatchRows(rows);
  };
  const removeBatchRow = (idx: number) => setBatchRows(batchRows.filter((_, i) => i !== idx));

  const submitBatch = async () => {
    const valid = batchRows.filter((r) => r.collectionId);
    if (valid.length === 0) return;
    setBatchSaving(true);
    try {
      await environmentApi.batch(valid.map((r) => ({
        collectionId: r.collectionId,
        temperature: r.temperature ? Number(r.temperature) : undefined,
        humidity: r.humidity ? Number(r.humidity) : undefined,
        luxLevel: r.luxLevel ? Number(r.luxLevel) : undefined,
        uvLevel: r.uvLevel ? Number(r.uvLevel) : undefined,
        airQuality: r.airQuality ? Number(r.airQuality) : undefined,
        observationLocation: r.observationLocation,
        notes: r.notes,
      })));
      setBatchOpen(false);
      setBatchRows([emptyBatch()]);
      fetchData();
    } finally {
      setBatchSaving(false);
    }
  };

  const tempAbnormal = (t?: number) => t != null && (t < 18 || t > 25);
  const humAbnormal = (h?: number) => h != null && (h < 45 || h > 60);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">环境观测记录</h1>
        <p className="page-subtitle">监测藏品存储环境的温湿度、光照与空气质量</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{avgTemp.toFixed(1)}℃</div>
          <div className="stat-label">平均温度</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-value">{avgHumidity.toFixed(1)}%</div>
          <div className="stat-label">平均湿度</div>
        </div>
        <div className="stat-card danger">
          <div className="stat-value">{alertCount}</div>
          <div className="stat-label">告警次数</div>
        </div>
      </div>

      {chartData.length > 0 && (
        <div className="card">
          <div className="card-title">温湿度趋势</div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" fontSize={12} />
              <YAxis yAxisId="temp" orientation="left" fontSize={12} />
              <YAxis yAxisId="hum" orientation="right" fontSize={12} />
              <Tooltip />
              <Legend />
              <Line yAxisId="temp" type="monotone" dataKey="temperature" stroke="#c53030" name="温度(℃)" dot={false} />
              <Line yAxisId="hum" type="monotone" dataKey="humidity" stroke="#2b6cb0" name="湿度(%)" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="card">
        <div className="search-bar" style={{ flexWrap: 'wrap' }}>
          <select value={filterCollection} onChange={(e) => setFilterCollection(e.target.value)} style={{ maxWidth: 200 }}>
            <option value="">全部藏品</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ maxWidth: 160 }} />
          <span className="text-muted">至</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ maxWidth: 160 }} />
          <input placeholder="位置搜索" value={location} onChange={(e) => setLocation(e.target.value)} style={{ maxWidth: 160 }} />
          <button className="btn-primary" onClick={handleSearch}>查询</button>
          <div style={{ flex: 1 }} />
          <button className="btn-secondary" onClick={() => setBatchOpen(true)}>批量录入</button>
          <button className="btn-primary" onClick={openCreate}>+ 新增观测</button>
        </div>

        {loading ? (
          <div className="loading"><div className="spinner" />加载中...</div>
        ) : observations.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🌡️</div>
            <p>暂无观测记录</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>观测时间</th><th>藏品</th><th>温度(℃)</th><th>湿度(%)</th>
                  <th>照度(lux)</th><th>UV</th><th>空气质量</th><th>位置</th>
                  <th>备注</th><th>操作人</th><th>操作</th>
                </tr>
              </thead>
              <tbody>
                {observations.map((o) => (
                  <tr key={o.id}>
                    <td>{dayjs(o.observedAt).format('YYYY-MM-DD HH:mm')}</td>
                    <td>{o.collection?.title || o.collectionId}</td>
                    <td style={{ color: tempAbnormal(o.temperature) ? 'var(--color-danger)' : undefined, fontWeight: tempAbnormal(o.temperature) ? 600 : 400 }}>
                      {o.temperature != null ? o.temperature : '-'}
                    </td>
                    <td style={{ color: humAbnormal(o.humidity) ? 'var(--color-danger)' : undefined, fontWeight: humAbnormal(o.humidity) ? 600 : 400 }}>
                      {o.humidity != null ? o.humidity : '-'}
                    </td>
                    <td>{o.luxLevel != null ? o.luxLevel : '-'}</td>
                    <td>{o.uvLevel != null ? o.uvLevel : '-'}</td>
                    <td>{o.airQuality != null ? o.airQuality : '-'}</td>
                    <td>{o.observationLocation || '-'}</td>
                    <td>{o.notes || '-'}</td>
                    <td>{o.observer?.displayName || '-'}</td>
                    <td>
                      <button className="btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={() => handleDelete(o.id)}>删除</button>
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
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">新增观测记录</div>
              <button className="modal-close" onClick={() => setFormOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>藏品 *</label>
                <select value={formData.collectionId} onChange={(e) => setFormData({ ...formData, collectionId: e.target.value })}>
                  <option value="">请选择藏品</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>温度(℃)</label>
                  <input type="number" step="0.1" value={formData.temperature} onChange={(e) => setFormData({ ...formData, temperature: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>湿度(%)</label>
                  <input type="number" step="0.1" value={formData.humidity} onChange={(e) => setFormData({ ...formData, humidity: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>照度(lux)</label>
                  <input type="number" value={formData.luxLevel} onChange={(e) => setFormData({ ...formData, luxLevel: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>UV</label>
                  <input type="number" step="0.1" value={formData.uvLevel} onChange={(e) => setFormData({ ...formData, uvLevel: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>空气质量</label>
                  <input type="number" step="0.1" value={formData.airQuality} onChange={(e) => setFormData({ ...formData, airQuality: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>观测位置</label>
                  <input value={formData.observationLocation} onChange={(e) => setFormData({ ...formData, observationLocation: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>备注</label>
                <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} />
              </div>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setFormOpen(false)}>取消</button>
                <button className="btn-primary" onClick={submitForm} disabled={saving || !formData.collectionId}>
                  {saving ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {batchOpen && (
        <div className="modal-overlay" onClick={() => setBatchOpen(false)}>
          <div className="modal" style={{ maxWidth: 900 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">批量录入观测记录</div>
              <button className="modal-close" onClick={() => setBatchOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              {batchRows.map((row, idx) => (
                <div key={idx} style={{ border: '1px solid var(--color-border)', borderRadius: 4, padding: 12, marginBottom: 12 }}>
                  <div className="flex-between mb-16">
                    <strong>记录 #{idx + 1}</strong>
                    {batchRows.length > 1 && (
                      <button className="btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={() => removeBatchRow(idx)}>移除</button>
                    )}
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>藏品</label>
                      <select value={row.collectionId} onChange={(e) => updateBatchRow(idx, 'collectionId', e.target.value)}>
                        <option value="">请选择</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>位置</label>
                      <input value={row.observationLocation} onChange={(e) => updateBatchRow(idx, 'observationLocation', e.target.value)} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>温度(℃)</label><input type="number" step="0.1" value={row.temperature} onChange={(e) => updateBatchRow(idx, 'temperature', e.target.value)} /></div>
                    <div className="form-group"><label>湿度(%)</label><input type="number" step="0.1" value={row.humidity} onChange={(e) => updateBatchRow(idx, 'humidity', e.target.value)} /></div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>照度(lux)</label><input type="number" value={row.luxLevel} onChange={(e) => updateBatchRow(idx, 'luxLevel', e.target.value)} /></div>
                    <div className="form-group"><label>UV</label><input type="number" step="0.1" value={row.uvLevel} onChange={(e) => updateBatchRow(idx, 'uvLevel', e.target.value)} /></div>
                  </div>
                  <div className="form-group">
                    <label>备注</label>
                    <textarea value={row.notes} onChange={(e) => updateBatchRow(idx, 'notes', e.target.value)} />
                  </div>
                </div>
              ))}
              <button className="btn-secondary btn-sm" onClick={addBatchRow}>+ 添加一条</button>
              <div className="form-actions">
                <button className="btn-secondary" onClick={() => setBatchOpen(false)}>取消</button>
                <button className="btn-primary" onClick={submitBatch} disabled={batchSaving}>
                  {batchSaving ? '提交中...' : `批量提交（${batchRows.filter((r) => r.collectionId).length} 条）`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
