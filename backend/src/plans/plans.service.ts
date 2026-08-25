import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  RestorationPlan,
  PlanPhase,
  Collection,
  ApprovalRequest,
  ApprovalStep,
} from '../entities';
import { CreatePlanDto, UpdatePlanDto, SubmitPlanDto } from './dto';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  ApprovalDecision,
  ApprovalStatus,
  CollectionStatus,
  PlanStatus,
  UserRole,
} from '../common/enums';
import { AuthUser } from '../common/current-user.decorator';

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(RestorationPlan) private readonly plans: Repository<RestorationPlan>,
    @InjectRepository(PlanPhase) private readonly phases: Repository<PlanPhase>,
    @InjectRepository(Collection) private readonly collections: Repository<Collection>,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreatePlanDto, actor: AuthUser) {
    const collection = await this.collections.findOne({ where: { id: dto.collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');

    const plan = this.plans.create({
      collectionId: dto.collectionId,
      title: dto.title,
      objective: dto.objective,
      rationale: dto.rationale,
      assessmentId: dto.assessmentId,
      status: PlanStatus.DRAFT,
      version: 1,
      createdBy: actor?.displayName,
      phases: (dto.phases || []).map((p) =>
        this.phases.create({
          sequence: p.sequence,
          name: p.name,
          description: p.description,
          method: p.method,
          plannedMaterials: p.plannedMaterials,
          estimatedDays: p.estimatedDays || 0,
        }),
      ),
    });
    const saved = await this.plans.save(plan);

    if (collection.status === CollectionStatus.ASSESSING ||
        collection.status === CollectionStatus.ARCHIVED) {
      collection.status = CollectionStatus.PLANNING;
      await this.collections.save(collection);
    }

    await this.audit.record({
      action: AuditAction.PLAN_CREATE,
      entityType: 'plan',
      entityId: saved.id,
      actor,
      metadata: { collectionId: dto.collectionId, title: saved.title },
    });
    return this.findOne(saved.id);
  }

  async findAll(collectionId?: string) {
    const where = collectionId ? { collectionId } : {};
    return this.plans.find({
      where,
      relations: ['phases'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const plan = await this.plans.findOne({
      where: { id },
      relations: ['phases', 'approvals', 'approvals.steps'],
    });
    if (!plan) throw new NotFoundException('修复计划不存在');
    plan.phases?.sort((a, b) => a.sequence - b.sequence);
    return plan;
  }

  async update(id: string, dto: UpdatePlanDto, actor: AuthUser) {
    const plan = await this.findOne(id);
    if (![PlanStatus.DRAFT, PlanStatus.RETURNED].includes(plan.status)) {
      throw new BadRequestException('仅草稿或被退回的计划可编辑');
    }
    if (dto.title !== undefined) plan.title = dto.title;
    if (dto.objective !== undefined) plan.objective = dto.objective;
    if (dto.rationale !== undefined) plan.rationale = dto.rationale;
    if (dto.assessmentId !== undefined) plan.assessmentId = dto.assessmentId;

    if (dto.phases) {
      // 重建阶段列表
      await this.phases.delete({ planId: id });
      plan.phases = dto.phases.map((p) =>
        this.phases.create({
          planId: id,
          sequence: p.sequence,
          name: p.name,
          description: p.description,
          method: p.method,
          plannedMaterials: p.plannedMaterials,
          estimatedDays: p.estimatedDays || 0,
          status: p.status,
        }),
      );
    }
    await this.plans.save(plan);
    await this.audit.record({
      action: AuditAction.PLAN_UPDATE,
      entityType: 'plan',
      entityId: id,
      actor,
      metadata: { version: plan.version },
    });
    return this.findOne(id);
  }

  /**
   * 提交计划进入多角色审批。
   * 若为被退回后再提交，则递增版本号并记录 resubmit 审计。
   * 整个操作（计划状态变更 + 审批单/步骤创建 + 审计）以事务方式落库。
   */
  async submit(id: string, dto: SubmitPlanDto, actor: AuthUser) {
    const plan = await this.findOne(id);
    if (![PlanStatus.DRAFT, PlanStatus.RETURNED].includes(plan.status)) {
      throw new BadRequestException('仅草稿或被退回的计划可提交审批');
    }
    if (!plan.phases || plan.phases.length === 0) {
      throw new BadRequestException('修复计划至少需要一个阶段');
    }
    const roles = dto.approverRoles?.length
      ? dto.approverRoles
      : [UserRole.MANAGER, UserRole.COMMITTEE];

    const isResubmit = plan.status === PlanStatus.RETURNED;

    return this.dataSource.transaction(async (manager) => {
      if (isResubmit) plan.version += 1;
      plan.status = PlanStatus.SUBMITTED;
      await manager.save(plan);

      const request = manager.create(ApprovalRequest, {
        planId: plan.id,
        planVersion: plan.version,
        status: ApprovalStatus.PENDING,
        currentStep: 1,
        submittedBy: actor?.displayName,
        note: dto.note,
        steps: roles.map((role, idx) =>
          manager.create(ApprovalStep, {
            sequence: idx + 1,
            approverRole: role,
            decision: ApprovalDecision.PENDING,
          }),
        ),
      });
      const savedReq = await manager.save(request);

      // 藏品进入审批中
      const collection = await manager.findOne(Collection, {
        where: { id: plan.collectionId },
      });
      if (collection) {
        collection.status = CollectionStatus.UNDER_REVIEW;
        await manager.save(collection);
      }

      await this.audit.recordWithManager(manager, {
        action: isResubmit ? AuditAction.PLAN_RESUBMIT : AuditAction.PLAN_SUBMIT,
        entityType: 'plan',
        entityId: plan.id,
        actor,
        metadata: {
          approvalRequestId: savedReq.id,
          version: plan.version,
          approverRoles: roles,
          note: dto.note,
        },
      });

      const fresh = await manager.findOne(RestorationPlan, {
        where: { id: plan.id },
        relations: ['phases', 'approvals', 'approvals.steps'],
      });
      fresh.phases?.sort((a, b) => a.sequence - b.sequence);
      return fresh;
    });
  }
}
