import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { PlanPhase } from '../database/entities/plan-phase.entity';
import { PlanVersion } from '../database/entities/plan-version.entity';
import { Approval } from '../database/entities/approval.entity';
import { ApprovalStep } from '../database/entities/approval-step.entity';
import { Collection } from '../database/entities/collection.entity';
import { User } from '../database/entities/user.entity';
import { ApprovalStatus, PlanStatus, StepStatus, UserRole } from '../database/enums';
import { AuditService } from '../common/audit.service';
import { PhaseDto, SubmitPlanDto, UpsertPlanDto } from './dto/plan.dto';

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(PlanVersion)
    private readonly versionRepo: Repository<PlanVersion>,
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async findAll(filter: { collectionId?: string; status?: string }) {
    const where: any = {};
    if (filter.collectionId) where.collectionId = filter.collectionId;
    if (filter.status) where.status = filter.status;
    const plans = await this.planRepo.find({
      where,
      relations: ['collection', 'createdBy', 'phases'],
      order: { updatedAt: 'DESC' },
    });
    return plans.map((p) => ({
      ...p,
      phaseCount: p.phases?.length || 0,
      phases: undefined,
    }));
  }

  async findOne(id: string) {
    const plan = await this.planRepo.findOne({
      where: { id },
      relations: ['collection', 'createdBy', 'phases', 'approvals', 'approvals.initiatedBy', 'approvals.planVersion', 'approvals.steps', 'approvals.steps.decidedBy'],
    });
    if (!plan) throw new NotFoundException('修复计划不存在');
    plan.phases?.sort((a, b) => a.sequence - b.sequence);
    plan.approvals?.sort((a, b) => b.round - a.round);
    for (const approval of plan.approvals || []) {
      approval.steps?.sort((a, b) => a.sequence - b.sequence);
    }
    return plan;
  }

  // 不可变版本快照列表（每次提交审批固化一版）
  async findVersions(planId: string) {
    const versions = await this.versionRepo.find({
      where: { planId },
      relations: ['submittedBy'],
      order: { version: 'DESC' },
    });
    const approvals = await this.approvalRepo.find({
      where: { planId },
      order: { round: 'DESC' },
    });
    return versions.map((v) => ({
      ...v,
      approvalStatus: approvals.find((a) => a.planVersionId === v.id)?.status || null,
    }));
  }

  private buildPhases(phases: PhaseDto[]): PlanPhase[] {
    return (phases || []).map((phase, index) => {
      const entity = new PlanPhase();
      entity.sequence = index + 1;
      entity.name = phase.name;
      entity.objective = phase.objective || null;
      entity.steps = phase.steps || null;
      entity.plannedMaterials = phase.plannedMaterials || null;
      entity.plannedStartDate = phase.plannedStartDate || null;
      entity.plannedEndDate = phase.plannedEndDate || null;
      return entity;
    });
  }

  async create(dto: UpsertPlanDto, user: User): Promise<RestorationPlan> {
    if (!dto.collectionId) throw new BadRequestException('缺少藏品 id');
    const collection = await this.collectionRepo.findOne({ where: { id: dto.collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');
    if (!dto.phases?.length) throw new BadRequestException('修复计划至少需要一个阶段');

    const plan = new RestorationPlan();
    plan.collectionId = dto.collectionId;
    plan.title = dto.title;
    plan.summary = dto.summary || null;
    plan.status = PlanStatus.DRAFT;
    plan.version = 1;
    plan.createdById = user.id;
    plan.phases = this.buildPhases(dto.phases);
    const saved = await this.planRepo.save(plan);

    await this.audit.record({
      entityType: 'PLAN',
      entityId: saved.id,
      action: 'PLAN_CREATE',
      summary: `编制修复计划（草稿）：${saved.title}`,
      detail: { collectionId: dto.collectionId, phaseCount: dto.phases.length },
      actor: user,
    });
    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpsertPlanDto, user: User): Promise<RestorationPlan> {
    const plan = await this.planRepo.findOne({ where: { id }, relations: ['phases'] });
    if (!plan) throw new NotFoundException('修复计划不存在');
    if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REJECTED) {
      throw new BadRequestException('只有草稿或已退回的计划可以编辑');
    }
    if (!dto.phases?.length) throw new BadRequestException('修复计划至少需要一个阶段');

    // 事务内替换阶段：显式删除旧阶段行，避免残留工作区旧记录（版本快照为 JSONB，不受影响）
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(PlanPhase, { planId: id });
      await manager.update(
        RestorationPlan,
        { id },
        { title: dto.title, summary: dto.summary || null },
      );
      const phases = this.buildPhases(dto.phases).map((ph) => {
        ph.planId = id;
        return ph;
      });
      await manager.save(phases);
    });

    await this.audit.record({
      entityType: 'PLAN',
      entityId: id,
      action: 'PLAN_UPDATE',
      summary: `修改修复计划：${dto.title}`,
      detail: { phaseCount: dto.phases.length, status: plan.status },
      actor: user,
    });
    return this.findOne(id);
  }

  // 提交审批：创建新一轮审批（藏品管理员 -> 学术委员会），计划进入审批中。整个过程事务化。
  async submit(id: string, dto: SubmitPlanDto, user: User): Promise<RestorationPlan> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, {
        where: { id },
        relations: ['phases'],
      });
      if (!plan) throw new NotFoundException('修复计划不存在');
      if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REJECTED) {
        throw new BadRequestException('只有草稿或已退回的计划可以提交审批');
      }
      if (!plan.phases || plan.phases.length === 0) {
        throw new BadRequestException('修复计划至少需要一个阶段');
      }

      const lastApproval = await manager.findOne(Approval, {
        where: { planId: id },
        order: { round: 'DESC' },
      });
      const round = (lastApproval?.round || 0) + 1;
      const submittedAt = new Date();

      plan.status = PlanStatus.SUBMITTED;
      plan.submittedAt = submittedAt;
      plan.version = round;
      await manager.save(plan);

      // 固化不可变版本快照：此后计划即使被修改，审批人看到的仍是提交时的方案
      const phasesSnapshot = [...(plan.phases || [])]
        .sort((a, b) => a.sequence - b.sequence)
        .map((ph) => ({
          sequence: ph.sequence,
          name: ph.name,
          objective: ph.objective,
          steps: ph.steps,
          plannedMaterials: ph.plannedMaterials,
          plannedStartDate: ph.plannedStartDate,
          plannedEndDate: ph.plannedEndDate,
        }));
      const version = manager.create(PlanVersion, {
        planId: id,
        version: round,
        title: plan.title,
        summary: plan.summary,
        phasesSnapshot,
        submittedById: user.id,
        submittedAt,
      });
      const savedVersion = await manager.save(version);

      const approval = manager.create(Approval, {
        planId: id,
        round,
        planVersionId: savedVersion.id,
        status: ApprovalStatus.PENDING,
        initiatedById: user.id,
        submitNote: dto.note || null,
      });
      approval.steps = [
        manager.create(ApprovalStep, { sequence: 1, role: UserRole.MANAGER, status: StepStatus.PENDING }),
        manager.create(ApprovalStep, { sequence: 2, role: UserRole.COMMITTEE, status: StepStatus.PENDING }),
      ];
      const savedApproval = await manager.save(approval);

      savedVersion.approvalId = savedApproval.id;
      await manager.save(savedVersion);

      await this.audit.record(
        {
          entityType: 'PLAN',
          entityId: id,
          action: 'PLAN_SUBMIT',
          summary: `提交修复计划审批（第 ${round} 轮）：${plan.title}`,
          detail: { round, note: dto.note || null },
          actor: user,
        },
        manager,
      );
      await this.audit.record(
        {
          entityType: 'APPROVAL',
          entityId: savedApproval.id,
          action: 'APPROVAL_START',
          summary: `发起第 ${round} 轮审批流程（藏品管理员 → 学术委员会）`,
          detail: { planId: id, round },
          actor: user,
        },
        manager,
      );
    }).then(() => this.findOne(id));
  }
}
