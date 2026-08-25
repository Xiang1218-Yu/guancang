import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addOperationLog,
  addPlanMaterial,
  addStage,
  completePlan,
  deletePlanMaterial,
  deleteStage,
  fetchPlan,
  startPlan,
  submitPlan,
  updatePlan,
  updateStage,
} from '../api/plans';
import { fetchMaterialBatches } from '../api/materials';
import { fileUrl } from '../api/misc';
import {
  APPROVAL_STATUS_COLORS,
  APPROVAL_STATUS_LABELS,
  CONDITION_LEVEL_COLORS,
  CONDITION_LEVEL_LABELS,
  DECISION_COLORS,
  DECISION_LABELS,
  PLAN_STATUS_COLORS,
  PLAN_STATUS_LABELS,
  STEP_ROLE_LABELS,
} from '../constants';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { fmtDate, fmtTime } from '../utils';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import UploadField from '../components/UploadField';
import type { ApprovalStep, PlanDetail, PlanStage } from '../api/types';

export default function PlanEditPage() {
  const { id = '' } = useParams();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [confirmAction, setConfirmAction] = useState<'submit' | 'start' | 'complete' | null>(null);
  // 复查关联环境观测的时间段筛选
  const [envFrom, setEnvFrom] = useState('');
  const [envTo, setEnvTo] = useState('');

  const planQuery = useQuery({
    queryKey: ['plan', id, envFrom, envTo],
    queryFn: () => fetchPlan(id, { envFrom: envFrom || undefined, envTo: envTo || undefined }),
    enabled: !!id,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['plan', id] });

  const actionMutation = useMutation({
    mutationFn: async (action: 'submit' | 'start' | 'complete') => {
      if (action === 'submit') await submitPlan(id);
      else if (action === 'start') await startPlan(id);
      else await completePlan(id);
    },
    onSuccess: (_, action) => {
      const msg = action === 'submit' ? '已提交审批' : action === 'start' ? '修复已开始' : '修复已完成';
      toast(msg, 'success');
      setConfirmAction(null);
      invalidate();
    },
    onError: (e) => toast(e instanceof Error ? e.message : '操作失败', 'error'),
  });

  if (planQuery.isLoading) return <div className="loading">加载中…</div>;
  if (planQuery.isError || !planQuery.data) {
    return (
      <div className="form-error">{planQuery.error instanceof Error ? planQuery.error.message : '计划不存在'}</div>
    );
  }

  const plan = planQuery.data;
  const editable = hasRole('RESTORER') && (plan.status === 'DRAFT' || plan.status === 'RETURNED');
  const returnedStep = plan.approvalTask?.steps.find((s) => s.decision === 'RETURN');
  const rejectedStep = plan.approvalTask?.steps.find((s) => s.decision === 'REJECT');

  return (
    <div>
      <div className="plan-header">
        <div className="plan-header-top">
          <StatusBadge label={PLAN_STATUS_LABELS[plan.status]} color={PLAN_STATUS_COLORS[plan.status]} size="large" />
          <h2>{plan.title}</h2>
        </div>
        <div className="plan-meta">
          <span>版本 V{plan.version}</span>
          <span>藏品：{plan.artifactName}</span>
          <span>创建人：{plan.createdByName || '—'}</span>
        </div>
        {plan.approvalTask && plan.approvalTask.steps.length > 0 && (
          <div className="approval-progress">
            {[...plan.approvalTask.steps]
              .sort((a, b) => a.stepOrder - b.stepOrder)
              .map((step) => (
                <StepNode key={step.id} step={step} task={plan.approvalTask!} />
              ))}
          </div>
        )}
      </div>

      {plan.status === 'RETURNED' && returnedStep && (
        <div className="return-banner">
          <div className="t">⚠ 计划已被退回，请修改后重新提交</div>
          <div>
            退回意见（{STEP_ROLE_LABELS[returnedStep.stepOrder] ?? '审批'} · {returnedStep.decidedByName || '—'} ·{' '}
            {fmtTime(returnedStep.decidedAt)}）：{returnedStep.comment || '无'}
          </div>
        </div>
      )}
      {plan.status === 'REJECTED' && rejectedStep && (
        <div className="return-banner" style={{ borderLeftColor: 'var(--red)', color: 'var(--red)' }}>
          <div className="t">✕ 计划已被驳回</div>
          <div>
            驳回意见（{rejectedStep.decidedByName || '—'} · {fmtTime(rejectedStep.decidedAt)}）：
            {rejectedStep.comment || '无'}
          </div>
        </div>
      )}

      <div className="two-col">
        <div>
          <BasicInfoCard plan={plan} editable={editable} onSaved={invalidate} />
          <StagesCard plan={plan} editable={editable} onChanged={invalidate} />
          <MaterialsCard plan={plan} editable={editable} onChanged={invalidate} />
          <OperationsCard plan={plan} onChanged={invalidate} />
        </div>
        <div>
          <SidePanel
            plan={plan}
            envFrom={envFrom}
            envTo={envTo}
            onEnvRangeChange={(from, to) => {
              setEnvFrom(from);
              setEnvTo(to);
            }}
          />
        </div>
      </div>

      {hasRole('RESTORER') && ['DRAFT', 'RETURNED', 'APPROVED', 'IN_PROGRESS'].includes(plan.status) && (
        <div className="action-bar">
          <span className="text-soft text-sm">
            {plan.status === 'DRAFT' || plan.status === 'RETURNED'
              ? '完善阶段与材料后，提交进入两级审批流程'
              : plan.status === 'APPROVED'
                ? '审批已通过，可开始实施修复'
                : '修复实施中，完成后请点击完成修复'}
          </span>
          <span className="spacer" />
          {(plan.status === 'DRAFT' || plan.status === 'RETURNED') && (
            <button className="btn btn-primary" onClick={() => setConfirmAction('submit')}>
              提交审批
            </button>
          )}
          {plan.status === 'APPROVED' && (
            <button className="btn btn-success" onClick={() => setConfirmAction('start')}>
              开始修复
            </button>
          )}
          {plan.status === 'IN_PROGRESS' && (
            <button className="btn btn-ochre" onClick={() => setConfirmAction('complete')}>
              完成修复
            </button>
          )}
        </div>
      )}

      <Modal
        open={confirmAction !== null}
        title="操作确认"
        onClose={() => setConfirmAction(null)}
      >
        <p>
          {confirmAction === 'submit' && '确认将该计划提交审批？提交后将进入「藏品管理员初审 → 学术委员会终审」流程，期间不可编辑。'}
          {confirmAction === 'start' && '确认开始修复？计划将转入「修复中」状态。'}
          {confirmAction === 'complete' && '确认完成修复？计划将标记为「已完成」。'}
        </p>
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={() => setConfirmAction(null)}>
            取消
          </button>
          <button
            className="btn btn-primary"
            disabled={actionMutation.isPending}
            onClick={() => confirmAction && actionMutation.mutate(confirmAction)}
          >
            {actionMutation.isPending ? '处理中…' : '确认'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function StepNode({ step, task }: { step: ApprovalStep; task: { currentStep: number; status: string } }) {
  const decided = !!step.decision;
  const isCurrent = task.status === 'PENDING' && task.currentStep === step.stepOrder;
  const cls = decided
    ? step.decision === 'APPROVE'
      ? 'done'
      : 'bad'
    : isCurrent
      ? 'current'
      : '';
  return (
    <div className={`approval-node ${cls}`} title={step.comment || undefined}>
      <span className="mark">
        {decided ? (step.decision === 'APPROVE' ? '✓' : '✕') : isCurrent ? '…' : '○'}
      </span>
      <span>
        {STEP_ROLE_LABELS[step.stepOrder] ?? `第 ${step.stepOrder} 步`}
        {decided && (
          <>
            {' · '}
            {DECISION_LABELS[step.decision!]}
            {step.decidedByName ? ` · ${step.decidedByName}` : ''}
          </>
        )}
        {!decided && isCurrent && ' · 审批中'}
        {step.comment && ` · ${step.comment}`}
      </span>
    </div>
  );
}

function BasicInfoCard({ plan, editable, onSaved }: { plan: PlanDetail; editable: boolean; onSaved: () => void }) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(plan.title);
  const [objective, setObjective] = useState(plan.objective);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => updatePlan(plan.id, { title: title.trim(), objective: objective.trim() }),
    onSuccess: () => {
      toast('基本信息已保存', 'success');
      setEditing(false);
      onSaved();
    },
    onError: (e) => setError(e instanceof Error ? e.message : '保存失败'),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !objective.trim()) {
      setError('标题与修复目标为必填项');
      return;
    }
    setError('');
    mutation.mutate();
  };

  return (
    <div className="card">
      <div className="card-title">
        基本信息
        {editable && !editing && (
          <button
            className="btn btn-sm"
            onClick={() => {
              setTitle(plan.title);
              setObjective(plan.objective);
              setError('');
              setEditing(true);
            }}
          >
            编辑
          </button>
        )}
      </div>
      {editing ? (
        <form onSubmit={handleSubmit}>
          {error && <div className="form-error">{error}</div>}
          <div className="form-item">
            <label>计划标题 *</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="form-item">
            <label>修复目标 *</label>
            <textarea className="textarea" value={objective} onChange={(e) => setObjective(e.target.value)} />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setEditing(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={mutation.isPending}>
              {mutation.isPending ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="kv">
            <span className="k">计划标题</span>
            {plan.title}
          </div>
          <div className="kv">
            <span className="k">修复目标</span>
            {plan.objective}
          </div>
        </>
      )}
    </div>
  );
}

const EMPTY_STAGE = { name: '', description: '', method: '', plannedStart: '', plannedEnd: '' };

function StagesCard({ plan, editable, onChanged }: { plan: PlanDetail; editable: boolean; onChanged: () => void }) {
  const { toast } = useToast();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_STAGE);
  const [addError, setAddError] = useState('');
  const [editForm, setEditForm] = useState(EMPTY_STAGE);
  const [editError, setEditError] = useState('');

  const addMutation = useMutation({
    mutationFn: () =>
      addStage(plan.id, {
        name: addForm.name.trim(),
        description: addForm.description.trim() || undefined,
        method: addForm.method.trim() || undefined,
        plannedStart: addForm.plannedStart || undefined,
        plannedEnd: addForm.plannedEnd || undefined,
      }),
    onSuccess: () => {
      toast('阶段已添加', 'success');
      setAddOpen(false);
      setAddForm(EMPTY_STAGE);
      onChanged();
    },
    onError: (e) => setAddError(e instanceof Error ? e.message : '添加失败'),
  });

  const editMutation = useMutation({
    mutationFn: (stageId: string) =>
      updateStage(plan.id, stageId, {
        name: editForm.name.trim(),
        description: editForm.description.trim() || undefined,
        method: editForm.method.trim() || undefined,
        plannedStart: editForm.plannedStart || undefined,
        plannedEnd: editForm.plannedEnd || undefined,
      }),
    onSuccess: () => {
      toast('阶段已保存', 'success');
      setExpandedId(null);
      onChanged();
    },
    onError: (e) => setEditError(e instanceof Error ? e.message : '保存失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: (stageId: string) => deleteStage(plan.id, stageId),
    onSuccess: () => {
      toast('阶段已删除', 'success');
      onChanged();
    },
    onError: (e) => toast(e instanceof Error ? e.message : '删除失败', 'error'),
  });

  const toggleExpand = (stage: PlanStage) => {
    if (expandedId === stage.id) {
      setExpandedId(null);
      return;
    }
    setEditForm({
      name: stage.name,
      description: stage.description ?? '',
      method: stage.method ?? '',
      plannedStart: stage.plannedStart ? stage.plannedStart.slice(0, 10) : '',
      plannedEnd: stage.plannedEnd ? stage.plannedEnd.slice(0, 10) : '',
    });
    setEditError('');
    setExpandedId(stage.id);
  };

  const stages = [...plan.stages].sort((a, b) => a.sequence - b.sequence);

  return (
    <div className="card">
      <div className="card-title">
        修复阶段（{stages.length}）
        {editable && (
          <button className="btn btn-ochre btn-sm" onClick={() => setAddOpen(true)}>
            ＋ 添加阶段
          </button>
        )}
      </div>
      {stages.length === 0 ? (
        <EmptyState text="尚未编排修复阶段" />
      ) : (
        stages.map((stage, idx) => (
          <div key={stage.id} className="stage-block">
            <div className="stage-head" onClick={() => toggleExpand(stage)}>
              <span className="stage-seq">{stage.sequence ?? idx + 1}</span>
              <span className="stage-name">{stage.name}</span>
              <span className="stage-dates">
                {stage.plannedStart || stage.plannedEnd
                  ? `${fmtDate(stage.plannedStart)} ~ ${fmtDate(stage.plannedEnd)}`
                  : '未排期'}
              </span>
              <span className="text-soft text-sm">{expandedId === stage.id ? '收起 ▲' : '展开 ▼'}</span>
            </div>
            {expandedId === stage.id && (
              <div className="stage-body">
                {editable ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editForm.name.trim()) {
                        setEditError('阶段名称为必填项');
                        return;
                      }
                      setEditError('');
                      editMutation.mutate(stage.id);
                    }}
                  >
                    {editError && <div className="form-error">{editError}</div>}
                    <div className="form-grid">
                      <div className="form-item">
                        <label>阶段名称 *</label>
                        <input
                          className="input"
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        />
                      </div>
                      <div className="form-item">
                        <label>修复工艺</label>
                        <input
                          className="input"
                          value={editForm.method}
                          onChange={(e) => setEditForm({ ...editForm, method: e.target.value })}
                        />
                      </div>
                      <div className="form-item">
                        <label>计划开始日期</label>
                        <input
                          className="input"
                          type="date"
                          value={editForm.plannedStart}
                          onChange={(e) => setEditForm({ ...editForm, plannedStart: e.target.value })}
                        />
                      </div>
                      <div className="form-item">
                        <label>计划结束日期</label>
                        <input
                          className="input"
                          type="date"
                          value={editForm.plannedEnd}
                          onChange={(e) => setEditForm({ ...editForm, plannedEnd: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="form-item">
                      <label>阶段描述</label>
                      <textarea
                        className="textarea"
                        value={editForm.description}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      />
                    </div>
                    <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm('确认删除该阶段？')) deleteMutation.mutate(stage.id);
                        }}
                      >
                        删除阶段
                      </button>
                      <button type="submit" className="btn btn-ochre btn-sm" disabled={editMutation.isPending}>
                        {editMutation.isPending ? '保存中…' : '保存阶段'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="kv">
                      <span className="k">阶段描述</span>
                      {stage.description || '—'}
                    </div>
                    <div className="kv">
                      <span className="k">修复工艺</span>
                      {stage.method || '—'}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ))
      )}

      <Modal open={addOpen} title="添加修复阶段" onClose={() => setAddOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!addForm.name.trim()) {
              setAddError('阶段名称为必填项');
              return;
            }
            setAddError('');
            addMutation.mutate();
          }}
        >
          {addError && <div className="form-error">{addError}</div>}
          <div className="form-item">
            <label>阶段名称 *</label>
            <input
              className="input"
              value={addForm.name}
              onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              placeholder="如：表面除尘、补缺、做旧"
            />
          </div>
          <div className="form-item">
            <label>阶段描述</label>
            <textarea
              className="textarea"
              value={addForm.description}
              onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
            />
          </div>
          <div className="form-item">
            <label>修复工艺</label>
            <input
              className="input"
              value={addForm.method}
              onChange={(e) => setAddForm({ ...addForm, method: e.target.value })}
            />
          </div>
          <div className="form-grid">
            <div className="form-item">
              <label>计划开始日期</label>
              <input
                className="input"
                type="date"
                value={addForm.plannedStart}
                onChange={(e) => setAddForm({ ...addForm, plannedStart: e.target.value })}
              />
            </div>
            <div className="form-item">
              <label>计划结束日期</label>
              <input
                className="input"
                type="date"
                value={addForm.plannedEnd}
                onChange={(e) => setAddForm({ ...addForm, plannedEnd: e.target.value })}
              />
            </div>
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setAddOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={addMutation.isPending}>
              {addMutation.isPending ? '添加中…' : '添加'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function MaterialsCard({ plan, editable, onChanged }: { plan: PlanDetail; editable: boolean; onChanged: () => void }) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [batchId, setBatchId] = useState('');
  const [stageId, setStageId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [error, setError] = useState('');

  const batchesQuery = useQuery({
    queryKey: ['material-batches', 'all'],
    queryFn: () => fetchMaterialBatches({}),
    enabled: addOpen,
  });

  const addMutation = useMutation({
    mutationFn: () =>
      addPlanMaterial(plan.id, {
        materialBatchId: batchId,
        stageId: stageId || undefined,
        quantity: Number(quantity),
        unit: unit.trim(),
      }),
    onSuccess: () => {
      toast('材料已添加', 'success');
      setAddOpen(false);
      setBatchId('');
      setStageId('');
      setQuantity('');
      setUnit('');
      onChanged();
    },
    onError: (e) => setError(e instanceof Error ? e.message : '添加失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: (planMaterialId: string) => deletePlanMaterial(plan.id, planMaterialId),
    onSuccess: () => {
      toast('材料已移除', 'success');
      onChanged();
    },
    onError: (e) => toast(e instanceof Error ? e.message : '删除失败', 'error'),
  });

  const stageName = (sid?: string | null) =>
    sid ? plan.stages.find((s) => s.id === sid)?.name ?? '—' : '—';

  return (
    <div className="card">
      <div className="card-title">
        材料清单（{plan.materials.length}）
        {editable && (
          <button className="btn btn-ochre btn-sm" onClick={() => setAddOpen(true)}>
            ＋ 添加材料
          </button>
        )}
      </div>
      {plan.materials.length === 0 ? (
        <EmptyState text="尚未登记使用材料" />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>材料名</th>
              <th>批次号</th>
              <th>类型</th>
              <th>关联阶段</th>
              <th>用量</th>
              <th>单位</th>
              {editable && <th>操作</th>}
            </tr>
          </thead>
          <tbody>
            {plan.materials.map((m) => (
              <tr key={m.id}>
                <td>{m.materialName}</td>
                <td>{m.batchNo}</td>
                <td>{m.materialType}</td>
                <td>{stageName(m.stageId)}</td>
                <td>{m.quantity}</td>
                <td>{m.unit}</td>
                {editable && (
                  <td>
                    <button
                      className="btn btn-danger btn-sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm('确认移除该材料？')) deleteMutation.mutate(m.id);
                      }}
                    >
                      删除
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Modal open={addOpen} title="添加使用材料" onClose={() => setAddOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!batchId) {
              setError('请选择材料批次');
              return;
            }
            const q = Number(quantity);
            if (!quantity || Number.isNaN(q) || q <= 0) {
              setError('用量必须为大于 0 的数字');
              return;
            }
            if (!unit.trim()) {
              setError('请填写单位');
              return;
            }
            setError('');
            addMutation.mutate();
          }}
        >
          {error && <div className="form-error">{error}</div>}
          <div className="form-item">
            <label>材料批次 *</label>
            <select className="select" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">请选择批次</option>
              {(batchesQuery.data ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}（{b.batchNo} · {b.materialType}）
                </option>
              ))}
            </select>
            {batchesQuery.isLoading && <div className="field-hint">批次加载中…</div>}
          </div>
          <div className="form-item">
            <label>关联阶段</label>
            <select className="select" value={stageId} onChange={(e) => setStageId(e.target.value)}>
              <option value="">不关联</option>
              {[...plan.stages]
                .sort((a, b) => a.sequence - b.sequence)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sequence}. {s.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="form-grid">
            <div className="form-item">
              <label>用量 *</label>
              <input
                className="input"
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div className="form-item">
              <label>单位 *</label>
              <input
                className="input"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="如：克、毫升、张"
              />
            </div>
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setAddOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-ochre" disabled={addMutation.isPending}>
              {addMutation.isPending ? '添加中…' : '添加'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function OperationsCard({ plan, onChanged }: { plan: PlanDetail; onChanged: () => void }) {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const [action, setAction] = useState('');
  const [detail, setDetail] = useState('');
  const [stageId, setStageId] = useState('');
  const [imageKeys, setImageKeys] = useState<string[]>([]);
  const [error, setError] = useState('');

  const canLog = hasRole('RESTORER') && plan.status === 'IN_PROGRESS';

  const mutation = useMutation({
    mutationFn: () =>
      addOperationLog(plan.id, {
        stageId: stageId || undefined,
        action: action.trim(),
        detail: detail.trim() || undefined,
        imageKeys: imageKeys.length > 0 ? imageKeys : undefined,
      }),
    onSuccess: () => {
      toast('操作已登记', 'success');
      setAction('');
      setDetail('');
      setStageId('');
      setImageKeys([]);
      onChanged();
    },
    onError: (e) => setError(e instanceof Error ? e.message : '登记失败'),
  });

  const logs = [...plan.operationLogs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <div className="card">
      <div className="card-title">修复操作日志（{logs.length}）</div>

      {canLog && (
        <form
          className="section-gap"
          style={{ borderBottom: '1px dashed var(--line)', paddingBottom: 16 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!action.trim()) {
              setError('请填写操作动作');
              return;
            }
            setError('');
            mutation.mutate();
          }}
        >
          {error && <div className="form-error">{error}</div>}
          <div className="form-grid">
            <div className="form-item">
              <label>操作动作 *</label>
              <input
                className="input"
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="如：表面除尘、粘接、补色"
              />
            </div>
            <div className="form-item">
              <label>关联阶段</label>
              <select className="select" value={stageId} onChange={(e) => setStageId(e.target.value)}>
                <option value="">不关联</option>
                {[...plan.stages]
                  .sort((a, b) => a.sequence - b.sequence)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.sequence}. {s.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div className="form-item">
            <label>操作详情</label>
            <textarea className="textarea" value={detail} onChange={(e) => setDetail(e.target.value)} />
          </div>
          <div className="form-item">
            <span className="form-label">过程影像</span>
            <UploadField value={imageKeys} onChange={setImageKeys} />
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-ochre" disabled={mutation.isPending}>
              {mutation.isPending ? '登记中…' : '登记操作'}
            </button>
          </div>
        </form>
      )}

      {logs.length === 0 ? (
        <EmptyState text="暂无操作日志" />
      ) : (
        <div className="timeline">
          {logs.map((log) => (
            <div key={log.id} className="timeline-item">
              <div className="timeline-head">
                <span className="timeline-title">{log.action}</span>
                <span className="timeline-time">{log.operatorName || '—'}</span>
                <span className="timeline-time">{fmtTime(log.createdAt)}</span>
              </div>
              <div className="timeline-body">
                {log.detail && <div>{log.detail}</div>}
                {log.imageKeys && log.imageKeys.length > 0 && (
                  <div className="thumb-row">
                    {log.imageKeys.map((key) => (
                      <a key={key} href={fileUrl(key)} target="_blank" rel="noreferrer">
                        <img src={fileUrl(key)} alt="操作影像" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SidePanel({
  plan,
  envFrom,
  envTo,
  onEnvRangeChange,
}: {
  plan: PlanDetail;
  envFrom: string;
  envTo: string;
  onEnvRangeChange: (from: string, to: string) => void;
}) {
  const navigate = useNavigate();
  const [draftFrom, setDraftFrom] = useState(envFrom);
  const [draftTo, setDraftTo] = useState(envTo);
  const reports = [...(plan.conditionReports ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const readings = [...(plan.environmentReadings ?? [])]
    .sort((a, b) => new Date(b.observedAt).getTime() - new Date(a.observedAt).getTime())
    .slice(0, envFrom || envTo ? 50 : 5);
  const approvalTasks = plan.approvalTasks ?? (plan.approvalTask ? [plan.approvalTask] : []);
  const previousPlans = (plan.relatedPlans ?? []).filter((p) => p.id !== plan.id);

  return (
    <div>
      <div className="card">
        <div className="card-title">复查关联 · 前序计划</div>
        {previousPlans.length === 0 ? (
          <EmptyState text="该藏品暂无其他修复计划" />
        ) : (
          previousPlans.map((p) => (
            <div key={p.id} className="kv clickable" onClick={() => navigate(`/plans/${p.id}/edit`)}>
              <div className="flex-between">
                <span>
                  V{p.version} {p.title}
                </span>
                <StatusBadge label={PLAN_STATUS_LABELS[p.status]} color={PLAN_STATUS_COLORS[p.status]} />
              </div>
              <div className="text-soft text-sm">
                {p.createdByName || '—'} · {fmtTime(p.createdAt)}
                {p.latestApprovalStatus && (
                  <>
                    {' · 审批结论：'}
                    {APPROVAL_STATUS_LABELS[p.latestApprovalStatus] ?? p.latestApprovalStatus}
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <div className="card-title">复查关联 · 状况评估</div>
        {reports.length === 0 ? (
          <EmptyState text="暂无评估记录" />
        ) : (
          reports.slice(0, 3).map((r) => (
            <div key={r.id} className="kv">
              <StatusBadge
                label={CONDITION_LEVEL_LABELS[r.conditionLevel]}
                color={CONDITION_LEVEL_COLORS[r.conditionLevel]}
              />{' '}
              <span className="text-soft text-sm">{fmtTime(r.createdAt)}</span>
              <div className="text-sm">{r.findings}</div>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <div className="card-title">复查关联 · 环境观测{envFrom || envTo ? '（按时间段）' : '（最近 5 条）'}</div>
        <div className="btn-row" style={{ marginBottom: 8 }}>
          <input
            type="date"
            className="input"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
            aria-label="开始日期"
          />
          <input
            type="date"
            className="input"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
            aria-label="结束日期"
          />
          <button className="btn btn-sm" onClick={() => onEnvRangeChange(draftFrom, draftTo)}>
            查询
          </button>
          {(envFrom || envTo) && (
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setDraftFrom('');
                setDraftTo('');
                onEnvRangeChange('', '');
              }}
            >
              重置
            </button>
          )}
        </div>
        {readings.length === 0 ? (
          <EmptyState text="暂无观测记录" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>时间</th>
                <th>温度</th>
                <th>湿度</th>
                <th>光照</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((r) => (
                <tr key={r.id}>
                  <td>{fmtTime(r.observedAt)}</td>
                  <td>{r.temperature ?? '—'}℃</td>
                  <td>{r.humidity ?? '—'}%</td>
                  <td>{r.lightLux ?? '—'}lux</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div className="card-title">审批历史（全部 {approvalTasks.length} 次）</div>
        {approvalTasks.length === 0 ? (
          <EmptyState text="尚未发起审批" />
        ) : (
          approvalTasks.map((task, idx) => (
            <div key={task.id} className="approval-task-block">
              <div className="flex-between" style={{ marginBottom: 6 }}>
                <span className="text-sm">
                  第 {idx + 1} 次提交 · {task.submittedByName || '—'}
                  {task.createdAt ? ` · ${fmtTime(task.createdAt)}` : ''}
                </span>
                <StatusBadge
                  label={APPROVAL_STATUS_LABELS[task.status] ?? task.status}
                  color={APPROVAL_STATUS_COLORS[task.status] ?? 'gray'}
                />
              </div>
              <div className="timeline">
                {[...task.steps]
                  .sort((a, b) => a.stepOrder - b.stepOrder)
                  .map((step) => (
                    <div
                      key={step.id}
                      className={`timeline-item ${
                        step.decision ? (step.decision === 'APPROVE' ? 'done' : 'bad') : 'pending'
                      }`}
                    >
                      <div className="timeline-head">
                        <span className="timeline-title">
                          {STEP_ROLE_LABELS[step.stepOrder] ?? `第 ${step.stepOrder} 步`}
                        </span>
                        {step.decision ? (
                          <StatusBadge label={DECISION_LABELS[step.decision]} color={DECISION_COLORS[step.decision]} />
                        ) : (
                          <StatusBadge label="待审批" color="gray" />
                        )}
                      </div>
                      <div className="timeline-body text-sm">
                        {step.decidedByName && <div>审批人：{step.decidedByName}</div>}
                        {step.decidedAt && <div>时间：{fmtTime(step.decidedAt)}</div>}
                        {step.comment && <div>意见：{step.comment}</div>}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
