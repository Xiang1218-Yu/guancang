import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { createConditionReport, fetchArtifact } from '../api/artifacts';
import { CONDITION_LEVEL_COLORS, CONDITION_LEVEL_LABELS } from '../constants';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/StatusBadge';
import UploadField from '../components/UploadField';
import type { ConditionLevel } from '../api/types';

const LEVELS: ConditionLevel[] = ['GOOD', 'FAIR', 'POOR', 'CRITICAL'];

export default function AssessmentNewPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [level, setLevel] = useState<ConditionLevel>('FAIR');
  const [findings, setFindings] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [imageKeys, setImageKeys] = useState<string[]>([]);
  const [error, setError] = useState('');

  const artifactQuery = useQuery({
    queryKey: ['artifact', id],
    queryFn: () => fetchArtifact(id),
    enabled: !!id,
  });

  const mutation = useMutation({
    mutationFn: () =>
      createConditionReport(id, {
        conditionLevel: level,
        findings: findings.trim(),
        recommendations: recommendations.trim() || undefined,
        imageKeys: imageKeys.length > 0 ? imageKeys : undefined,
      }),
    onSuccess: () => {
      toast('状况评估已提交', 'success');
      navigate(`/artifacts/${id}`);
    },
    onError: (e) => setError(e instanceof Error ? e.message : '提交失败'),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!findings.trim()) {
      setError('请填写发现描述');
      return;
    }
    setError('');
    mutation.mutate();
  };

  return (
    <div style={{ maxWidth: 760 }}>
      <h1 className="page-title">新建状况评估</h1>
      <p className="page-desc">
        藏品：{artifactQuery.data ? `${artifactQuery.data.name}（${artifactQuery.data.accessionNo}）` : '加载中…'}
      </p>

      <div className="card">
        <form onSubmit={handleSubmit}>
          {error && <div className="form-error">{error}</div>}

          <div className="form-item">
            <span className="form-label">
              保存状况级别<span className="req">*</span>
            </span>
            <div className="radio-group">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  className={`radio-card ${level === lv ? 'checked' : ''}`}
                  onClick={() => setLevel(lv)}
                >
                  <StatusBadge label={CONDITION_LEVEL_LABELS[lv]} color={CONDITION_LEVEL_COLORS[lv]} />
                </button>
              ))}
            </div>
          </div>

          <div className="form-item">
            <label>
              发现描述<span style={{ color: 'var(--red)' }}> *</span>
            </label>
            <textarea
              className="textarea"
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              placeholder="病害、损伤、保存状况等检查发现的详细描述"
            />
          </div>

          <div className="form-item">
            <label>保护建议</label>
            <textarea
              className="textarea"
              value={recommendations}
              onChange={(e) => setRecommendations(e.target.value)}
              placeholder="选填：建议采取的保护修复措施"
            />
          </div>

          <div className="form-item">
            <span className="form-label">检查影像</span>
            <UploadField value={imageKeys} onChange={setImageKeys} hint="可上传多张检查影像，将作为评估证据附件" />
          </div>

          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => navigate(`/artifacts/${id}`)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={mutation.isPending}>
              {mutation.isPending ? '提交中…' : '提交评估'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
