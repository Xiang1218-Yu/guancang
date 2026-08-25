import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, FindOptionsWhere } from 'typeorm';
import {
  RestorationPlan,
  RestorationStep,
  OperationLog,
  MaterialUsage,
  Collection,
  User,
  Approval,
  AuditLog,
  PlanStatus,
  StepStatus,
  OperationType,
  ApprovalStage,
  ApprovalDecision,
  AuditAction,
  UserRole,
} from '../../entities';

@Injectable()
export class RestorationPlansService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(RestorationStep)
    private readonly stepRepo: Repository<RestorationStep>,
    @InjectRepository(OperationLog)
    private readonly logRepo: Repository<OperationLog>,
    @InjectRepository(MaterialUsage)
    private readonly materialUsageRepo: Repository<MaterialUsage>,
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepo: Repository<AuditLog>,
  ) {}

  async list(query: any, userId: string) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const where: FindOptionsWhere<RestorationPlan> = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.collectionId) {
      where.collectionId = query.collectionId;
    }

    const qb = this.planRepo
      .createQueryBuilder('plan')
      .leftJoinAndSelect('plan.author', 'author')
      .leftJoinAndSelect('plan.collection', 'collection')
      .where(where);

    if (query.keyword) {
      qb.andWhere(
        '(plan.title ILIKE :keyword OR plan.summary ILIKE :keyword OR plan.objective ILIKE :keyword)',
        { keyword: `%${query.keyword}%` },
      );
    }

    qb.orderBy('plan.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();

    return { data, total, page, limit };
  }

  async detail(id: string) {
    const plan = await this.planRepo.findOne({
      where: { id },
      relations: [
        'steps',
        'approvals',
        'approvals.reviewer',
        'approvals.auditLogs',
        'approvals.auditLogs.actor',
        'operationLogs',
        'operationLogs.operator',
        'operationLogs.step',
        'materialUsages',
        'materialUsages.material',
        'materialUsages.step',
        'author',
        'collection',
        'previousVersion',
      ],
      order: {
        steps: { orderIndex: 'ASC' },
        operationLogs: { operatedAt: 'DESC' },
      },
    });

    if (!plan) {
      throw new NotFoundException('修复计划不存在');
    }

    return plan;
  }

  async create(dto: any, userId: string) {
    const collection = await this.collectionRepo.findOne({
      where: { id: dto.collectionId },
    });
    if (!collection) {
      throw new NotFoundException('藏品不存在');
    }

    const plan = this.planRepo.create({
      title: dto.title,
      summary: dto.summary,
      objective: dto.objective,
      riskAssessment: dto.riskAssessment,
      expectedOutcome: dto.expectedOutcome,
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      expectedEndDate: dto.expectedEndDate ? new Date(dto.expectedEndDate) : undefined,
      collectionId: dto.collectionId,
      authorId: userId,
      version: 1,
      status: PlanStatus.DRAFT,
    });

    return this.planRepo.save(plan);
  }

  async update(id: string, dto: any) {
    const plan = await this.findPlanOrFail(id);

    if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REVISION_REQUIRED) {
      throw new BadRequestException('只有草稿或待修改状态的计划才能编辑');
    }

    if (dto.title !== undefined) plan.title = dto.title;
    if (dto.summary !== undefined) plan.summary = dto.summary;
    if (dto.objective !== undefined) plan.objective = dto.objective;
    if (dto.riskAssessment !== undefined) plan.riskAssessment = dto.riskAssessment;
    if (dto.expectedOutcome !== undefined) plan.expectedOutcome = dto.expectedOutcome;
    if (dto.startDate !== undefined)
      plan.startDate = dto.startDate ? new Date(dto.startDate) : undefined;
    if (dto.expectedEndDate !== undefined)
      plan.expectedEndDate = dto.expectedEndDate ? new Date(dto.expectedEndDate) : undefined;

    return this.planRepo.save(plan);
  }

  async submit(id: string, userId: string, ipAddress: string, userAgent: string) {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, { where: { id } });
      if (!plan) throw new NotFoundException('修复计划不存在');

      if (
        plan.status !== PlanStatus.DRAFT &&
        plan.status !== PlanStatus.REVISION_REQUIRED
      ) {
        throw new BadRequestException('只有草稿或待修改的计划才能提交审批');
      }

      const existingPending = await manager.findOne(Approval, {
        where: { planId: id, decision: ApprovalDecision.PENDING },
      });
      if (existingPending) {
        throw new BadRequestException('该计划已有待处理的审批');
      }

      const previousStatus = plan.status;
      plan.status = PlanStatus.SUBMITTED;
      await manager.save(plan);

      const approval = manager.create(Approval, {
        planId: id,
        stage: ApprovalStage.COLLECTION_MANAGER,
        decision: ApprovalDecision.PENDING,
        round: 1,
      });
      await manager.save(approval);

      await manager.save(
        manager.create(AuditLog, {
          action: AuditAction.APPROVAL_REQUESTED,
          description: `计划「${plan.title}」提交审批，发起 ${ApprovalStage.COLLECTION_MANAGER} 阶段审批`,
          approvalId: approval.id,
          planId: id,
          actorId: userId,
          ipAddress,
          userAgent,
          previousState: { planStatus: previousStatus },
          newState: { planStatus: PlanStatus.SUBMITTED, approvalStage: ApprovalStage.COLLECTION_MANAGER },
        }),
      );

      await manager.save(
        manager.create(OperationLog, {
          planId: id,
          operatorId: userId,
          collectionId: plan.collectionId,
          operationType: OperationType.PLAN_SUBMITTED,
          description: `计划「${plan.title}」已提交审批`,
        }),
      );

      return manager.findOne(RestorationPlan, {
        where: { id },
        relations: [
          'steps', 'approvals', 'approvals.reviewer', 'approvals.auditLogs',
          'operationLogs', 'operationLogs.operator', 'materialUsages',
          'materialUsages.material', 'materialUsages.step',
          'author', 'collection',
        ],
        order: { steps: { orderIndex: 'ASC' } },
      });
    });
  }

  async start(id: string, userId: string) {
    const plan = await this.findPlanOrFail(id);

    if (plan.status !== PlanStatus.APPROVED) {
      throw new BadRequestException('只有已批准的计划才能开始执行');
    }

    plan.status = PlanStatus.IN_PROGRESS;
    if (!plan.startDate) {
      plan.startDate = new Date();
    }
    await this.planRepo.save(plan);

    await this.recordLog({
      planId: plan.id,
      operatorId: userId,
      collectionId: plan.collectionId,
      operationType: OperationType.OTHER,
      description: `计划「${plan.title}」开始执行`,
    });

    return this.detail(id);
  }

  async complete(id: string, userId: string) {
    const plan = await this.findPlanOrFail(id);

    if (plan.status !== PlanStatus.IN_PROGRESS) {
      throw new BadRequestException('只有进行中的计划才能完成');
    }

    plan.status = PlanStatus.COMPLETED;
    plan.completedDate = new Date();
    await this.planRepo.save(plan);

    await this.recordLog({
      planId: plan.id,
      operatorId: userId,
      collectionId: plan.collectionId,
      operationType: OperationType.PLAN_COMPLETED,
      description: `计划「${plan.title}」已完成`,
    });

    return this.detail(id);
  }

  async resubmit(id: string, userId: string, ipAddress: string, userAgent: string) {
    return this.dataSource.transaction(async (manager) => {
      const oldPlan = await manager.findOne(RestorationPlan, {
        where: { id },
        relations: ['steps', 'materialUsages'],
      });
      if (!oldPlan) throw new NotFoundException('修复计划不存在');

      if (oldPlan.status !== PlanStatus.REVISION_REQUIRED) {
        throw new BadRequestException('只有被退回修改的计划才能重新提交');
      }

      const newPlan = manager.create(RestorationPlan, {
        title: oldPlan.title,
        summary: oldPlan.summary,
        objective: oldPlan.objective,
        riskAssessment: oldPlan.riskAssessment,
        expectedOutcome: oldPlan.expectedOutcome,
        startDate: oldPlan.startDate,
        expectedEndDate: oldPlan.expectedEndDate,
        collectionId: oldPlan.collectionId,
        authorId: userId,
        previousVersionId: oldPlan.id,
        version: oldPlan.version + 1,
        status: PlanStatus.DRAFT,
      });
      const savedNewPlan = await manager.save(newPlan);

      const stepIdMap = new Map<string, string>();
      for (const oldStep of oldPlan.steps ?? []) {
        const newStep = manager.create(RestorationStep, {
          planId: savedNewPlan.id,
          orderIndex: oldStep.orderIndex,
          title: oldStep.title,
          description: oldStep.description,
          technique: oldStep.technique,
          tools: oldStep.tools,
          phase: oldStep.phase,
          notes: oldStep.notes,
          status: StepStatus.PENDING,
          startedAt: undefined,
          completedAt: undefined,
        });
        const savedStep = await manager.save(newStep);
        stepIdMap.set(oldStep.id, savedStep.id);
      }

      let mappedMaterialCount = 0;
      for (const oldUsage of oldPlan.materialUsages ?? []) {
        const mappedStepId = oldUsage.stepId
          ? stepIdMap.get(oldUsage.stepId)
          : undefined;
        const newUsage = manager.create(MaterialUsage, {
          planId: savedNewPlan.id,
          materialId: oldUsage.materialId,
          quantity: oldUsage.quantity,
          unit: oldUsage.unit,
          purpose: oldUsage.purpose,
          stepId: mappedStepId,
        });
        await manager.save(newUsage);
        if (mappedStepId) mappedMaterialCount++;
      }

      await manager.save(
        manager.create(AuditLog, {
          action: AuditAction.PLAN_VERSION_CREATED,
          description: `计划「${oldPlan.title}」基于版本 ${oldPlan.version} 创建新版本 ${savedNewPlan.version}（可编辑草稿），已复制 ${oldPlan.steps?.length ?? 0} 个步骤、${oldPlan.materialUsages?.length ?? 0} 条材料记录（${mappedMaterialCount} 条保留步骤关联）`,
          planId: savedNewPlan.id,
          actorId: userId,
          ipAddress,
          userAgent,
          previousState: { oldPlanId: oldPlan.id, oldVersion: oldPlan.version, oldStatus: oldPlan.status },
          newState: { newPlanId: savedNewPlan.id, newVersion: savedNewPlan.version, newStatus: PlanStatus.DRAFT },
        }),
      );

      await manager.save(
        manager.create(OperationLog, {
          planId: savedNewPlan.id,
          operatorId: userId,
          collectionId: savedNewPlan.collectionId,
          operationType: OperationType.PLAN_RESUBMITTED,
          description: `基于版本 ${oldPlan.version} 创建可编辑新版本 ${savedNewPlan.version}，步骤和材料已复制`,
          details: { previousVersionId: oldPlan.id, previousVersion: oldPlan.version, copiedSteps: oldPlan.steps?.length ?? 0 },
        }),
      );

      return manager.findOne(RestorationPlan, {
        where: { id: savedNewPlan.id },
        relations: [
          'steps', 'approvals', 'operationLogs', 'operationLogs.operator',
          'materialUsages', 'materialUsages.material', 'materialUsages.step',
          'author', 'collection', 'previousVersion',
        ],
        order: { steps: { orderIndex: 'ASC' } },
      });
    });
  }

  async addStep(planId: string, dto: any) {
    const plan = await this.findPlanOrFail(planId);
    if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REVISION_REQUIRED) {
      throw new BadRequestException('只有草稿或待修改的计划才能添加步骤');
    }

    const step = this.stepRepo.create({
      planId,
      orderIndex: dto.orderIndex,
      title: dto.title,
      description: dto.description,
      technique: dto.technique,
      tools: dto.tools,
      phase: dto.phase ?? 1,
      notes: dto.notes,
      status: StepStatus.PENDING,
    });

    return this.stepRepo.save(step);
  }

  async updateStep(planId: string, stepId: string, dto: any) {
    const plan = await this.findPlanOrFail(planId);
    if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REVISION_REQUIRED) {
      throw new BadRequestException('只有草稿或待修改的计划才能编辑步骤');
    }

    const step = await this.findStepOrFail(planId, stepId);

    if (dto.orderIndex !== undefined) step.orderIndex = dto.orderIndex;
    if (dto.title !== undefined) step.title = dto.title;
    if (dto.description !== undefined) step.description = dto.description;
    if (dto.technique !== undefined) step.technique = dto.technique;
    if (dto.tools !== undefined) step.tools = dto.tools;
    if (dto.phase !== undefined) step.phase = dto.phase;
    if (dto.notes !== undefined) step.notes = dto.notes;

    return this.stepRepo.save(step);
  }

  async deleteStep(planId: string, stepId: string) {
    const plan = await this.findPlanOrFail(planId);
    if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REVISION_REQUIRED) {
      throw new BadRequestException('只有草稿或待修改的计划才能删除步骤');
    }

    const step = await this.findStepOrFail(planId, stepId);
    await this.stepRepo.remove(step);
    return { success: true };
  }

  async startStep(planId: string, stepId: string, userId: string) {
    const plan = await this.findPlanOrFail(planId);
    if (plan.status !== PlanStatus.IN_PROGRESS) {
      throw new BadRequestException('计划不在执行中，无法开始步骤');
    }

    const step = await this.findStepOrFail(planId, stepId);

    if (step.status !== StepStatus.PENDING) {
      throw new BadRequestException('只有待开始的步骤才能开始');
    }

    step.status = StepStatus.IN_PROGRESS;
    step.startedAt = new Date();
    await this.stepRepo.save(step);

    await this.recordLog({
      planId,
      stepId,
      operatorId: userId,
      collectionId: plan.collectionId,
      operationType: OperationType.STEP_STARTED,
      description: `步骤「${step.title}」已开始`,
    });

    return this.detail(planId);
  }

  async completeStep(planId: string, stepId: string, userId: string) {
    const plan = await this.findPlanOrFail(planId);
    if (plan.status !== PlanStatus.IN_PROGRESS) {
      throw new BadRequestException('计划不在执行中，无法完成步骤');
    }

    const step = await this.findStepOrFail(planId, stepId);

    if (step.status !== StepStatus.IN_PROGRESS) {
      throw new BadRequestException('只有进行中的步骤才能完成');
    }

    step.status = StepStatus.COMPLETED;
    step.completedAt = new Date();
    await this.stepRepo.save(step);

    await this.recordLog({
      planId,
      stepId,
      operatorId: userId,
      collectionId: plan.collectionId,
      operationType: OperationType.STEP_COMPLETED,
      description: `步骤「${step.title}」已完成`,
    });

    return this.detail(planId);
  }

  async addLog(planId: string, dto: any, userId: string) {
    const plan = await this.findPlanOrFail(planId);

    const log = this.logRepo.create({
      planId,
      operatorId: userId,
      collectionId: plan.collectionId,
      stepId: dto.stepId || undefined,
      operationType: dto.operationType,
      description: dto.description,
      details: dto.details || undefined,
      imageUrl: dto.imageUrl || undefined,
    });

    return this.logRepo.save(log);
  }

  async listLogs(planId: string) {
    await this.findPlanOrFail(planId);

    return this.logRepo.find({
      where: { planId },
      relations: ['operator', 'step'],
      order: { operatedAt: 'DESC' },
    });
  }

  async getHistory(collectionId: string) {
    const collection = await this.collectionRepo.findOne({
      where: { id: collectionId },
    });
    if (!collection) {
      throw new NotFoundException('藏品不存在');
    }

    return this.planRepo.find({
      where: { collectionId },
      relations: ['author', 'previousVersion'],
      order: { version: 'ASC' },
    });
  }

  private async findPlanOrFail(id: string): Promise<RestorationPlan> {
    const plan = await this.planRepo.findOne({ where: { id } });
    if (!plan) {
      throw new NotFoundException('修复计划不存在');
    }
    return plan;
  }

  private async findStepOrFail(
    planId: string,
    stepId: string,
  ): Promise<RestorationStep> {
    const step = await this.stepRepo.findOne({
      where: { id: stepId, planId },
    });
    if (!step) {
      throw new NotFoundException('修复步骤不存在');
    }
    return step;
  }

  private async recordLog(data: {
    planId: string;
    operatorId: string;
    collectionId: string;
    operationType: OperationType;
    description: string;
    stepId?: string;
    details?: Record<string, unknown>;
    imageUrl?: string;
  }): Promise<OperationLog> {
    const log = this.logRepo.create({
      planId: data.planId,
      operatorId: data.operatorId,
      collectionId: data.collectionId,
      stepId: data.stepId || undefined,
      operationType: data.operationType,
      description: data.description,
      details: data.details || undefined,
      imageUrl: data.imageUrl || undefined,
    });
    return this.logRepo.save(log);
  }
}
