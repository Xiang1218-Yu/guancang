import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, AuditLog, fmtDateTime, OverviewStats, PLAN_STATUS_LABEL } from '../api';
import { Card, StatusBadge } from '../components/ui';
import { useAuth } from '../auth';

const ACTION_LABEL: Record<string, string> = {
  COLLECTION_CREATE: '建立藏品档案',
  COLLECTION_UPDATE: '更新藏品档案',
  IMAGE_UPLOAD: '上传检查影像',
  CONDITION_ASSESS: '状况评估',
  PLAN_CREATE: '编制修复计划',
  PLAN_UPDATE: '修改修复计划',
  PLAN_SUBMIT: '提交审批',
  PLAN_APPROVED: '计划获批准',
  PLAN_REJECTED: '计划被退回',
  APPROVAL_START: '发起审批流程',
  APPROVAL_STEP_APPROVE: '审批节点通过',
  APPROVAL_APPROVE: '审批全部通过',
  APPROVAL_REJECT: '审批退回',
  MATERIAL_REGISTER: '登记材料批次',
  OPERATION_LOG: '登记修复操作',
  ENV_OBSERVE: '环境观测',
  REVIEW_CREATE: '修复复查',
  EVIDENCE_EXPORT: '导出证据包',
};

export default function OverviewPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<OverviewStats | null>(null);

  useEffect(() => {
    api<OverviewStats>('/overview').then(setStats).catch(() => {});
  }, []);

  if (!stats) return <div className="empty">加载中…</div>;

  return (
    <div>
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="stat">
          <div className="num">{stats.totalCollections}</div>
          <div className="label">馆藏藏品</div>
        </div>
        <div className={`stat ${stats.myPendingCount > 0 ? 'alert' : ''}`}>
          <div className="num">{stats.myPendingCount}</div>
          <div className="label">我的待审批</div>
        </div>
        <div className="stat">
          <div className="num">{stats.totalPlans}</div>
          <div className="label">修复计划（草稿 {stats.plansByStatus.DRAFT || 0} · 审批中 {stats.plansByStatus.SUBMITTED || 0}）</div>
        </div>
        <div className="stat">
          <div className="num">{stats.totalMaterials}</div>
          <div className="label">材料批次 · 环境记录 {stats.totalObservations} 条</div>
        </div>
      </div>

      <div className="grid grid-2">
        <Card title="最近修复计划" extra={<Link to="/plans">全部计划 →</Link>}>
          <table className="tbl">
            <tbody>
              {stats.recentPlans.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/plans/${p.id}`}>
                      {p.title}
                      <span className="muted small">（v{p.version}）</span>
                    </Link>
                    <div className="muted small">{p.collectionName} · {p.createdByName}</div>
                  </td>
                  <td style={{ width: 90 }}>
                    <StatusBadge status={p.status} map={PLAN_STATUS_LABEL} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="最新协作动态（审计轨迹）" extra={<Link to="/approvals">审批队列 →</Link>}>
          <ul className="timeline">
            {stats.recentAudits.map((a: AuditLog) => (
              <li key={a.id}>
                <div>
                  <b>{a.actor?.name}</b>
                  <span className="muted">（{a.actorRole === 'RESTORER' ? '修复师' : a.actorRole === 'MANAGER' ? '管理员' : '学术委员'}）</span>
                  {' '}{ACTION_LABEL[a.action] || a.action}
                </div>
                <div className="muted small">{a.summary}</div>
                <div className="tl-time">{fmtDateTime(a.createdAt)}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="证据链完整性提示">
        <div className="kv">
          <dt>已批准计划</dt><dd>{stats.plansByStatus.APPROVED || 0} 版，可查「方案—审批—材料—操作—环境—复查」完整链路</dd>
          <dt>退回再提交</dt><dd>{stats.plansByStatus.REJECTED || 0} 版计划处于退回状态，修复师可修改后重新提交，每轮审批均留痕</dd>
          <dt>复查预警</dt><dd>{stats.newDamageReviews > 0 ? `⚠️ 有 ${stats.newDamageReviews} 条复查记录发现新损伤` : '暂无修复后新损伤报告'}</dd>
          <dt>证据导出</dt><dd>已生成 {stats.totalExports} 份证据包，<Link to="/evidence">前往证据导出 →</Link></dd>
        </div>
      </Card>
    </div>
  );
}
