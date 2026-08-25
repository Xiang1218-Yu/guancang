import { useMemo, useState, type FormEvent } from 'react';
import ReactECharts from 'echarts-for-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createReading, fetchLocations, fetchReadings } from '../api/environment';
import { fetchArtifacts } from '../api/artifacts';
import { useToast } from '../hooks/useToast';
import { fmtTime } from '../utils';
import EmptyState from '../components/EmptyState';
import dayjs from 'dayjs';

type MetricKey = 'temperature' | 'humidity' | 'lightLux';

const METRIC_OPTIONS: { value: MetricKey; label: string; unit: string; color: string }[] = [
  { value: 'temperature', label: '温度', unit: '℃', color: '#b03a2e' },
  { value: 'humidity', label: '湿度', unit: '%', color: '#2d5f8a' },
  { value: 'lightLux', label: '光照', unit: 'lux', color: '#c07a1f' },
];

export default function EnvironmentPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [location, setLocation] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [metric, setMetric] = useState<MetricKey>('temperature');

  const [form, setForm] = useState({ location: '', artifactId: '', temperature: '', humidity: '', lightLux: '', note: '' });
  const [formError, setFormError] = useState('');

  const locationsQuery = useQuery({ queryKey: ['env-locations'], queryFn: fetchLocations });

  const readingsQuery = useQuery({
    queryKey: ['environment', location, from, to],
    queryFn: () =>
      fetchReadings({
        location: location || undefined,
        from: from ? dayjs(from).startOf('day').toISOString() : undefined,
        to: to ? dayjs(to).endOf('day').toISOString() : undefined,
        limit: 200,
      }),
  });

  const artifactsQuery = useQuery({
    queryKey: ['artifacts', 'all-for-select'],
    queryFn: () => fetchArtifacts({ page: 1, pageSize: 200 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createReading({
        location: form.location.trim(),
        artifactId: form.artifactId || undefined,
        temperature: form.temperature === '' ? undefined : Number(form.temperature),
        humidity: form.humidity === '' ? undefined : Number(form.humidity),
        lightLux: form.lightLux === '' ? undefined : Number(form.lightLux),
        note: form.note.trim() || undefined,
      }),
    onSuccess: () => {
      toast('观测记录已登记', 'success');
      setForm({ location: '', artifactId: '', temperature: '', humidity: '', lightLux: '', note: '' });
      queryClient.invalidateQueries({ queryKey: ['environment'] });
      queryClient.invalidateQueries({ queryKey: ['env-locations'] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : '登记失败'),
  });

  const chartOption = useMemo(() => {
    const meta = METRIC_OPTIONS.find((m) => m.value === metric)!;
    const rows = [...(readingsQuery.data ?? [])]
      .filter((r) => r[metric] !== null && r[metric] !== undefined)
      .sort((a, b) => new Date(a.observedAt).getTime() - new Date(b.observedAt).getTime());
    return {
      grid: { left: 50, right: 24, top: 40, bottom: 60 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: unknown) => `${v} ${meta.unit}`,
      },
      xAxis: {
        type: 'category' as const,
        data: rows.map((r) => dayjs(r.observedAt).format('MM-DD HH:mm')),
        axisLabel: { color: '#7a7365' },
      },
      yAxis: {
        type: 'value' as const,
        name: `${meta.label}（${meta.unit}）`,
        axisLabel: { color: '#7a7365' },
        splitLine: { lineStyle: { color: '#e2d9c6' } },
      },
      series: [
        {
          name: meta.label,
          type: 'line' as const,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: rows.map((r) => r[metric]),
          lineStyle: { color: meta.color, width: 2 },
          itemStyle: { color: meta.color },
          areaStyle: { color: meta.color, opacity: 0.08 },
        },
      ],
    };
  }, [readingsQuery.data, metric]);

  const readings = readingsQuery.data ?? [];

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!form.location.trim()) {
      setFormError('观测位置为必填项');
      return;
    }
    for (const key of ['temperature', 'humidity', 'lightLux'] as const) {
      const v = form[key];
      if (v !== '' && Number.isNaN(Number(v))) {
        setFormError('温度 / 湿度 / 光照必须为数字');
        return;
      }
    }
    setFormError('');
    createMutation.mutate();
  };

  return (
    <div>
      <h1 className="page-title">环境观测</h1>
      <p className="page-desc">库房与展厅温湿度、光照监测 · 为修复决策提供环境证据</p>

      <div className="card">
        <div className="card-title">观测趋势</div>
        <div className="filter-bar">
          <div className="form-item">
            <label>位置</label>
            <select className="select" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="">全部位置</option>
              {(locationsQuery.data ?? []).map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
          <div className="form-item">
            <label>开始日期</label>
            <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="form-item">
            <label>结束日期</label>
            <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="form-item">
            <label>指标</label>
            <select className="select" value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)}>
              {METRIC_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}（{m.unit}）
                </option>
              ))}
            </select>
          </div>
        </div>
        {readingsQuery.isLoading ? (
          <div className="loading">图表加载中…</div>
        ) : readings.length === 0 ? (
          <EmptyState text="当前筛选条件下暂无观测数据" />
        ) : (
          <ReactECharts option={chartOption} className="chart-box" notMerge />
        )}
      </div>

      <div className="card">
        <div className="card-title">登记观测</div>
        <form onSubmit={handleCreate}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="form-grid">
            <div className="form-item">
              <label>观测位置 *</label>
              <input
                className="input"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="如：一号库房、书画展厅"
                list="env-location-list"
              />
              <datalist id="env-location-list">
                {(locationsQuery.data ?? []).map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>
            <div className="form-item">
              <label>关联藏品</label>
              <select
                className="select"
                value={form.artifactId}
                onChange={(e) => setForm({ ...form, artifactId: e.target.value })}
              >
                <option value="">不关联</option>
                {(artifactsQuery.data?.items ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}（{a.accessionNo}）
                  </option>
                ))}
              </select>
            </div>
            <div className="form-item">
              <label>温度（℃）</label>
              <input
                className="input"
                type="number"
                step="any"
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>湿度（%）</label>
              <input
                className="input"
                type="number"
                step="any"
                value={form.humidity}
                onChange={(e) => setForm({ ...form, humidity: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>光照（lux）</label>
              <input
                className="input"
                type="number"
                step="any"
                value={form.lightLux}
                onChange={(e) => setForm({ ...form, lightLux: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>备注</label>
              <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-ochre" disabled={createMutation.isPending}>
              {createMutation.isPending ? '登记中…' : '登记观测'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-title">观测记录（{readings.length}）</div>
        {readingsQuery.isLoading ? (
          <div className="loading">加载中…</div>
        ) : readingsQuery.isError ? (
          <div className="form-error">
            {readingsQuery.error instanceof Error ? readingsQuery.error.message : '加载失败'}
          </div>
        ) : readings.length === 0 ? (
          <EmptyState text="暂无观测记录" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>时间</th>
                <th>位置</th>
                <th>关联藏品</th>
                <th>温度(℃)</th>
                <th>湿度(%)</th>
                <th>光照(lux)</th>
                <th>观测人</th>
                <th>备注</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((r) => (
                <tr key={r.id}>
                  <td>{fmtTime(r.observedAt)}</td>
                  <td>{r.location}</td>
                  <td>{r.artifactName || '—'}</td>
                  <td>{r.temperature ?? '—'}</td>
                  <td>{r.humidity ?? '—'}</td>
                  <td>{r.lightLux ?? '—'}</td>
                  <td>{r.observedByName || '—'}</td>
                  <td>{r.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
