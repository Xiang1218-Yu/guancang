import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { OperationLog } from '../../entities/operation-log.entity';
import { Artifact } from '../../entities/artifact.entity';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { ApprovalTaskStatus, ArtifactStatus, PlanStatus, UserRole } from '../../entities/enums';
import {
  AddPlanMaterialDto,
  CreateOperationLogDto,
  CreatePlanDto,
  CreateStageDto,
  UpdatePlanDto,
  UpdateStageDto,
} from './dto/plan.dto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(RestorationPlan)
    private readonly plans: Repository<RestorationPlan>,
    @InjectRepository(PlanStage)
    private readonly stages: Repository<PlanStage>,
    @InjectRepository(PlanMaterial)
    private readonly planMaterials: Repository<PlanMaterial>,
    @InjectRepository(MaterialBatch)
    private readonly batches: Repository<MaterialBatch>,
    @InjectRepository(OperationLog)
    private readonly operationLogs: Repository<OperationLog>,
    @InjectRepository(Artifact)
    private readonly artifacts: Repository<Artifact>,
    @InjectRepository(ApprovalTask)
    private readonly tasks: Repository<ApprovalTask>,
    @InjectRepository(ApprovalStep)
    private readonly steps: Repository<ApprovalStep>,
    @InjectRepository(ConditionReport)
    private readonly reports: Repository<ConditionReport>,
    @InjectRepository(EnvironmentReading)
    private readonly readings: Repository<EnvironmentReading>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  /** 计划列表，补充藏品名称 */
  async list(filters: { artifactId?: string; status?: string }) {
    const qb = this.plans.createQueryBuilder('p').orderBy('p."createdAt"', 'DESC');
    if (filters.artifactId) qb.andWhere('p."artifactId" = :artifactId', { artifactId: filters.artifactId });
    if (filters.status) qb.andWhere('p.status = :status', { status: filters.status });
    const items = await qb.getMany();
    const artifactIds = [...new Set(items.map((p) => p.artifactId))];
    const artifacts = artifactIds.length
      ? await this.artifacts.find({ where: { id: In(artifactIds) } })
      : [];
    const nameMap = new Map(artifacts.map((a) => [a.id, a.name]));
    return items.map((p) => ({ ...p, artifactName: nameMap.get(p.artifactId) ?? null }));
  }

  /** 创建计划，版本号 = 该藏品现有计划数 + 1 */
  async create(user: AuthUser, dto: CreatePlanDto): Promise<RestorationPlan> {
    const artifact = await this.artifacts.findOne({ where: { id: dto.artifactId } });
    if (!artifact) throw new NotFoundException('藏品不存在');
    const count = await this.plans.count({ where: { artifactId: dto.artifactId } });
    return this.plans.save(
      this.plans.create({
        artifactId: dto.artifactId,
        version: count + 1,
        title: dto.title,
        objective: dto.objective,
        status: PlanStatus.DRAFT,
        createdById: user.sub,
        createdByName: user.displayName,
      }),
    );
  }

  /**
   * 计划详情：聚合阶段、用料、操作日志、审批、评估与环境数据
   * 复查关联：前序计划（同藏品全部计划及最新审批结论）、本计划全部审批任务与意见、
   * 指定时间段（envFrom/envTo）的环境观测
   */
  async detail(id: string, envFilter: { envFrom?: string; envTo?: string } = {}) {
    const plan = await this.plans.findOne({ where: { id } });
    if (!plan) throw new NotFoundException('计划不存在');
    const artifact = await this.artifacts.findOne({ where: { id: plan.artifactId } });
    const stages = await this.stages.find({ where: { planId: id }, order: { sequence: 'ASC' } });
    const materials = await this.materialsWithBatch(id);
    const operationLogs = await this.operationLogs.find({
      where: { planId: id },
      order: { createdAt: 'DESC' },
    });

    // 本计划全部审批任务（退回再提交会产生多条），逐条带步骤与意见
    const allTasks = await this.tasks.find({ where: { planId: id }, order: { createdAt: 'ASC' } });
    const taskIds = allTasks.map((t) => t.id);
    const allSteps = taskIds.length
      ? await this.steps.find({ where: { taskId: In(taskIds) }, order: { stepOrder: 'ASC' } })
      : [];
    const approvalTasks = allTasks.map((t) => ({
      ...t,
      steps: allSteps.filter((s) => s.taskId === t.id),
    }));
    const approvalTask = approvalTasks.length ? approvalTasks[approvalTasks.length - 1] : null;

    // 前序计划：同藏品全部计划摘要，附各自最新审批任务状态
    const siblingPlans = await this.plans.find({
      where: { artifactId: plan.artifactId },
      order: { version: 'DESC' },
      select: ['id', 'version', 'title', 'status', 'createdByName', 'createdAt'],
    });
    const siblingIds = siblingPlans.map((p) => p.id);
    const siblingTasks = siblingIds.length
      ? await this.tasks.find({ where: { planId: In(siblingIds) }, order: { createdAt: 'DESC' } })
      : [];
    const latestTaskByPlan = new Map<string, ApprovalTask>();
    for (const t of siblingTasks) {
      if (!latestTaskByPlan.has(t.planId)) latestTaskByPlan.set(t.planId, t);
    }
    const relatedPlans = siblingPlans.map((p) => ({
      ...p,
      latestApprovalStatus: latestTaskByPlan.get(p.id)?.status ?? null,
    }));

    const conditionReports = await this.reports.find({
      where: { artifactId: plan.artifactId },
      order: { createdAt: 'DESC' },
      select: ['id', 'conditionLevel', 'findings', 'recommendations', 'authorName', 'createdAt'],
    });

    // 环境观测：支持按时间段过滤（复查时圈定观测窗口）
    const envQb = this.readings
      .createQueryBuilder('e')
      .where('e."artifactId" = :artifactId', { artifactId: plan.artifactId })
      .orderBy('e."observedAt"', 'DESC')
      .limit(envFilter.envFrom || envFilter.envTo ? 200 : 20);
    if (envFilter.envFrom) envQb.andWhere('e."observedAt" >= :envFrom', { envFrom: envFilter.envFrom });
    if (envFilter.envTo) envQb.andWhere('e."observedAt" <= :envTo', { envTo: envFilter.envTo });
    const environmentReadings = await envQb.getMany();

    return {
      ...plan,
      artifactName: artifact?.name ?? null,
      stages,
      materials,
      operationLogs,
      approvalTask,
      approvalTasks,
      relatedPlans,
      conditionReports,
      environmentReadings,
    };
  }

  /** 编辑计划（仅草稿/退回状态） */
  async update(id: string, dto: UpdatePlanDto): Promise<RestorationPlan> {
    const plan = await this.plans.findOne({ where: { id } });
    if (!plan) throw new NotFoundException('计划不存在');
    if (![PlanStatus.DRAFT, PlanStatus.RETURNED].includes(plan.status)) {
      throw new BadRequestException('当前状态的计划不可编辑');
    }
    Object.assign(plan, dto);
    return this.plans.save(plan);
  }

  /** 新增阶段，sequence 未给时取 max+1 */
  async addStage(planId: string, dto: CreateStageDto): Promise<PlanStage> {
    await this.ensurePlanExists(planId);
    let sequence = dto.sequence;
    if (!sequence) {
      const row = await this.stages
        .createQueryBuilder('s')
        .select('MAX(s.sequence)', 'max')
        .where('s."planId" = :planId', { planId })
        .getRawOne<{ max: number | null }>();
      sequence = (row?.max ?? 0) + 1;
    }
    return this.stages.save(this.stages.create({ ...dto, planId, sequence }));
  }

  async updateStage(planId: string, stageId: string, dto: UpdateStageDto): Promise<PlanStage> {
    const stage = await this.stages.findOne({ where: { id: stageId, planId } });
    if (!stage) throw new NotFoundException('阶段不存在');
    Object.assign(stage, dto);
    return this.stages.save(stage);
  }

  async removeStage(planId: string, stageId: string): Promise<void> {
    const stage = await this.stages.findOne({ where: { id: stageId, planId } });
    if (!stage) throw new NotFoundException('阶段不存在');
    // 解除用料与该阶段的关联，避免悬空引用
    await this.planMaterials.update({ planId, stageId }, { stageId: null as unknown as string });
    await this.stages.delete({ id: stageId });
  }

  /** 添加计划用料：落库 + 审计，同一事务（材料追溯链关键写入） */
  async addMaterial(planId: string, dto: AddPlanMaterialDto, user: AuthUser): Promise<PlanMaterial> {
    await this.ensurePlanExists(planId);
    const batch = await this.batches.findOne({ where: { id: dto.materialBatchId } });
    if (!batch) throw new NotFoundException('材料批次不存在');
    if (dto.stageId) {
      const stage = await this.stages.findOne({ where: { id: dto.stageId, planId } });
      if (!stage) throw new BadRequestException('阶段不存在或不属于该计划');
    }
    return this.dataSource.transaction(async (manager) => {
      const pm = await manager.save(manager.create(PlanMaterial, { ...dto, planId }));
      await this.audit.record(manager, {
        entityType: 'RestorationPlan',
        entityId: planId,
        action: 'PLAN_MATERIAL_ADD',
        actor: user,
        detail: {
          planMaterialId: pm.id,
          materialBatchId: batch.id,
          batchNo: batch.batchNo,
          materialName: batch.name,
          stageId: dto.stageId ?? null,
          quantity: dto.quantity,
          unit: dto.unit,
        },
      });
      return pm;
    });
  }

  /** 移除计划用料：删除 + 审计（留存原记录快照），同一事务 */
  async removeMaterial(planId: string, planMaterialId: string, user: AuthUser): Promise<void> {
    const pm = await this.planMaterials.findOne({ where: { id: planMaterialId, planId } });
    if (!pm) throw new NotFoundException('计划用料不存在');
    const batch = await this.batches.findOne({ where: { id: pm.materialBatchId } });
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(PlanMaterial, { id: planMaterialId });
      await this.audit.record(manager, {
        entityType: 'RestorationPlan',
        entityId: planId,
        action: 'PLAN_MATERIAL_REMOVE',
        actor: user,
        detail: {
          planMaterialId,
          materialBatchId: pm.materialBatchId,
          batchNo: batch?.batchNo ?? null,
          materialName: batch?.name ?? null,
          stageId: pm.stageId ?? null,
          quantity: pm.quantity,
          unit: pm.unit,
        },
      });
    });
  }

  /**
   * 提交审批：计划状态 + 审批任务（两级步骤）+ 审计，同一事务
   */
  async submit(id: string, user: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, { where: { id } });
      if (!plan) throw new NotFoundException('计划不存在');
      if (![PlanStatus.DRAFT, PlanStatus.RETURNED].includes(plan.status)) {
        throw new BadRequestException('计划当前状态不可提交');
      }
      const stageCount = await manager.count(PlanStage, { where: { planId: id } });
      if (stageCount < 1) {
        throw new BadRequestException('计划至少需要包含一个阶段才能提交');
      }

      plan.status = PlanStatus.IN_APPROVAL;
      await manager.save(plan);

      const task = await manager.save(
        manager.create(ApprovalTask, {
          planId: id,
          submittedById: user.sub,
          submittedByName: user.displayName,
          status: ApprovalTaskStatus.PENDING,
          currentStep: 1,
        }),
      );
      await manager.save([
        manager.create(ApprovalStep, { taskId: task.id, stepOrder: 1, role: UserRole.REGISTRAR }),
        manager.create(ApprovalStep, { taskId: task.id, stepOrder: 2, role: UserRole.COMMITTEE }),
      ]);

      await this.audit.record(manager, {
        entityType: 'RestorationPlan',
        entityId: id,
        action: 'PLAN_SUBMIT',
        actor: user,
        detail: { taskId: task.id },
      });

      return task;
    });
  }

  /** 开始执行（仅已批准计划）：计划 + 藏品状态联动，同事务审计 */
  async start(id: string, user: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, { where: { id } });
      if (!plan) throw new NotFoundException('计划不存在');
      if (plan.status !== PlanStatus.APPROVED) {
        throw new BadRequestException('仅已批准的计划可以开始执行');
      }
      plan.status = PlanStatus.IN_PROGRESS;
      await manager.save(plan);

      const artifact = await manager.findOne(Artifact, { where: { id: plan.artifactId } });
      if (artifact) {
        artifact.status = ArtifactStatus.IN_RESTORATION;
        await manager.save(artifact);
      }

      await this.audit.record(manager, {
        entityType: 'RestorationPlan',
        entityId: id,
        action: 'PLAN_START',
        actor: user,
        detail: { artifactId: plan.artifactId },
      });

      return plan;
    });
  }

  /** 完成计划（仅执行中）：计划 + 藏品状态联动，同事务审计 */
  async complete(id: string, user: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, { where: { id } });
      if (!plan) throw new NotFoundException('计划不存在');
      if (plan.status !== PlanStatus.IN_PROGRESS) {
        throw new BadRequestException('仅执行中的计划可以标记完成');
      }
      plan.status = PlanStatus.COMPLETED;
      await manager.save(plan);

      const artifact = await manager.findOne(Artifact, { where: { id: plan.artifactId } });
      if (artifact) {
        artifact.status = ArtifactStatus.RESTORED;
        await manager.save(artifact);
      }

      await this.audit.record(manager, {
        entityType: 'RestorationPlan',
        entityId: id,
        action: 'PLAN_COMPLETE',
        actor: user,
        detail: { artifactId: plan.artifactId },
      });

      return plan;
    });
  }

  /** 记录修复操作（仅执行中计划）：操作日志 + 审计同事务 */
  async addOperation(id: string, user: AuthUser, dto: CreateOperationLogDto): Promise<OperationLog> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, { where: { id } });
      if (!plan) throw new NotFoundException('计划不存在');
      if (plan.status !== PlanStatus.IN_PROGRESS) {
        throw new BadRequestException('仅执行中的计划可以记录操作');
      }
      if (dto.stageId) {
        const stage = await manager.findOne(PlanStage, { where: { id: dto.stageId, planId: id } });
        if (!stage) throw new BadRequestException('阶段不存在或不属于该计划');
      }

      const log = await manager.save(
        manager.create(OperationLog, {
          planId: id,
          stageId: dto.stageId,
          operatorId: user.sub,
          operatorName: user.displayName,
          action: dto.action,
          detail: dto.detail,
          imageKeys: dto.imageKeys,
        }),
      );

      await this.audit.record(manager, {
        entityType: 'RestorationPlan',
        entityId: id,
        action: 'PLAN_OPERATION',
        actor: user,
        detail: { operationLogId: log.id, stageId: dto.stageId ?? null, action: dto.action },
      });

      return log;
    });
  }

  /** 用料联表批次信息 */
  private async materialsWithBatch(planId: string) {
    return this.planMaterials
      .createQueryBuilder('pm')
      .leftJoin(MaterialBatch, 'b', 'b.id = pm."materialBatchId"')
      .select([
        'pm.id AS id',
        'pm."planId" AS "planId"',
        'pm."stageId" AS "stageId"',
        'pm."materialBatchId" AS "materialBatchId"',
        'pm.quantity AS quantity',
        'pm.unit AS unit',
        'b.name AS "materialName"',
        'b."batchNo" AS "batchNo"',
        'b."materialType" AS "materialType"',
      ])
      .where('pm."planId" = :planId', { planId })
      .getRawMany();
  }

  private async ensurePlanExists(planId: string): Promise<RestorationPlan> {
    const plan = await this.plans.findOne({ where: { id: planId } });
    if (!plan) throw new NotFoundException('计划不存在');
    return plan;
  }
}
