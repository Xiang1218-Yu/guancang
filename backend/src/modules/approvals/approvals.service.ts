import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { Artifact } from '../../entities/artifact.entity';
import { ApprovalDecision, ApprovalTaskStatus, PlanStatus } from '../../entities/enums';
import { DecideDto } from './dto/decide.dto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

@Injectable()
export class ApprovalsService {
  constructor(
    @InjectRepository(ApprovalTask)
    private readonly tasks: Repository<ApprovalTask>,
    @InjectRepository(ApprovalStep)
    private readonly steps: Repository<ApprovalStep>,
    @InjectRepository(RestorationPlan)
    private readonly plans: Repository<RestorationPlan>,
    @InjectRepository(PlanStage)
    private readonly stages: Repository<PlanStage>,
    @InjectRepository(PlanMaterial)
    private readonly planMaterials: Repository<PlanMaterial>,
    @InjectRepository(Artifact)
    private readonly artifacts: Repository<Artifact>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  /**
   * 审批任务列表，含计划/藏品/提交人/步骤信息
   * mine=1 时只返回“当前待办步骤角色 == 当前用户角色 且任务待处理”的任务
   */
  async list(user: AuthUser, filters: { status?: string; mine?: string }) {
    const qb = this.tasks.createQueryBuilder('t').orderBy('t."createdAt"', 'DESC');
    if (filters.status) qb.andWhere('t.status = :status', { status: filters.status });
    const tasks = await qb.getMany();
    if (tasks.length === 0) return [];

    const planIds = [...new Set(tasks.map((t) => t.planId))];
    const plans = await this.plans.find({ where: { id: In(planIds) } });
    const planMap = new Map(plans.map((p) => [p.id, p]));
    const artifactIds = [...new Set(plans.map((p) => p.artifactId))];
    const artifacts = artifactIds.length
      ? await this.artifacts.find({ where: { id: In(artifactIds) } })
      : [];
    const artifactMap = new Map(artifacts.map((a) => [a.id, a]));
    const taskSteps = await this.steps.find({
      where: { taskId: In(tasks.map((t) => t.id)) },
      order: { stepOrder: 'ASC' },
    });
    const stepsMap = new Map<string, ApprovalStep[]>();
    for (const s of taskSteps) {
      const arr = stepsMap.get(s.taskId) ?? [];
      arr.push(s);
      stepsMap.set(s.taskId, arr);
    }

    let result = tasks.map((t) => {
      const plan = planMap.get(t.planId);
      const artifact = plan ? artifactMap.get(plan.artifactId) : undefined;
      return {
        ...t,
        planTitle: plan?.title ?? null,
        artifactName: artifact?.name ?? null,
        steps: stepsMap.get(t.id) ?? [],
      };
    });

    if (filters.mine === '1') {
      result = result.filter((t) => {
        if (t.status !== ApprovalTaskStatus.PENDING) return false;
        const current = t.steps.find((s) => s.stepOrder === t.currentStep);
        return current?.role === user.role;
      });
    }
    return result;
  }

  /** 审批详情：任务 + 步骤 + 计划摘要（阶段/用料） */
  async detail(id: string) {
    const task = await this.tasks.findOne({ where: { id } });
    if (!task) throw new NotFoundException('审批任务不存在');
    const steps = await this.steps.find({ where: { taskId: id }, order: { stepOrder: 'ASC' } });
    const plan = await this.plans.findOne({ where: { id: task.planId } });
    if (!plan) throw new NotFoundException('计划不存在');
    const artifact = await this.artifacts.findOne({ where: { id: plan.artifactId } });
    const stages = await this.stages.find({ where: { planId: plan.id }, order: { sequence: 'ASC' } });
    const materials = await this.planMaterials
      .createQueryBuilder('pm')
      .leftJoin(MaterialBatch, 'b', 'b.id = pm."materialBatchId"')
      .select([
        'pm.id AS id',
        'pm."stageId" AS "stageId"',
        'pm."materialBatchId" AS "materialBatchId"',
        'pm.quantity AS quantity',
        'pm.unit AS unit',
        'b.name AS "materialName"',
        'b."batchNo" AS "batchNo"',
        'b."materialType" AS "materialType"',
      ])
      .where('pm."planId" = :planId', { planId: plan.id })
      .getRawMany();
    return {
      ...task,
      steps,
      plan: {
        id: plan.id,
        title: plan.title,
        objective: plan.objective,
        version: plan.version,
        status: plan.status,
        artifactName: artifact?.name ?? null,
        stages,
        materials,
      },
    };
  }

  /**
   * 审批决策（事务）：
   * 校验任务待处理 + 当前步骤角色匹配 → 写步骤 → 推进/完结任务 → 联动计划状态 → 审计
   */
  async decide(user: AuthUser, id: string, dto: DecideDto) {
    return this.dataSource.transaction(async (manager) => {
      const task = await manager.findOne(ApprovalTask, { where: { id } });
      if (!task) throw new NotFoundException('审批任务不存在');
      if (task.status !== ApprovalTaskStatus.PENDING) {
        throw new BadRequestException('该审批任务已处理完毕');
      }
      const steps = await manager.find(ApprovalStep, {
        where: { taskId: id },
        order: { stepOrder: 'ASC' },
      });
      const current = steps.find((s) => s.stepOrder === task.currentStep);
      if (!current) throw new BadRequestException('审批步骤数据异常');
      if (current.role !== user.role) {
        throw new ForbiddenException('当前审批步骤不属于您的角色');
      }

      // 写入当前步骤的决策
      current.decision = dto.decision;
      current.comment = dto.comment ?? null;
      current.decidedById = user.sub;
      current.decidedByName = user.displayName;
      current.decidedAt = new Date();
      await manager.save(current);

      const plan = await manager.findOne(RestorationPlan, { where: { id: task.planId } });
      if (!plan) throw new NotFoundException('计划不存在');

      if (dto.decision === ApprovalDecision.APPROVE) {
        const next = steps.find((s) => s.stepOrder > task.currentStep);
        if (next) {
          // 推进到下一步
          task.currentStep = next.stepOrder;
        } else {
          // 最后一步通过，任务与计划同时批准
          task.status = ApprovalTaskStatus.APPROVED;
          task.decidedAt = new Date();
          plan.status = PlanStatus.APPROVED;
        }
      } else if (dto.decision === ApprovalDecision.REJECT) {
        task.status = ApprovalTaskStatus.REJECTED;
        task.decidedAt = new Date();
        plan.status = PlanStatus.REJECTED;
      } else {
        task.status = ApprovalTaskStatus.RETURNED;
        task.decidedAt = new Date();
        plan.status = PlanStatus.RETURNED;
      }
      await manager.save(task);
      await manager.save(plan);

      await this.audit.record(manager, {
        entityType: 'ApprovalTask',
        entityId: task.id,
        action: 'APPROVAL_DECIDE',
        actor: user,
        detail: {
          planId: plan.id,
          stepOrder: current.stepOrder,
          decision: dto.decision,
          comment: dto.comment ?? null,
        },
      });

      return { task, step: current };
    });
  }
}
