import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Approval } from '../database/entities/approval.entity';
import { ApprovalStep } from '../database/entities/approval-step.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { User } from '../database/entities/user.entity';
import { ApprovalStatus, PlanStatus, StepStatus, UserRole, ROLE_LABELS } from '../database/enums';
import { AuditService } from '../common/audit.service';
import { DecisionDto } from './dto/decision.dto';

@Injectable()
export class ApprovalsService {
  constructor(
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    @InjectRepository(ApprovalStep)
    private readonly stepRepo: Repository<ApprovalStep>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  // 当前用户的待办审批队列：只返回轮到该角色处理且上一节点均已通过的步骤
  async queue(user: User) {
    const steps = await this.stepRepo.find({
      where: { status: StepStatus.PENDING, role: user.role },
      relations: ['approval', 'approval.plan', 'approval.plan.collection', 'approval.planVersion', 'approval.initiatedBy', 'approval.steps'],
      order: { sequence: 'ASC' },
    });
    const actionable: Array<{ step: ApprovalStep; approval: Approval; plan: RestorationPlan; collection: any }> = [];
    for (const step of steps) {
      const approval = step.approval;
      if (!approval || approval.status !== ApprovalStatus.PENDING) continue;
      const siblings = [...(approval.steps || [])].sort((a, b) => a.sequence - b.sequence);
      const priorOk = siblings
        .filter((s) => s.sequence < step.sequence)
        .every((s) => s.status === StepStatus.APPROVED);
      if (!priorOk) continue;
      actionable.push({
        step,
        approval: { ...approval, steps: siblings },
        plan: approval.plan,
        collection: approval.plan?.collection,
      });
    }
    actionable.sort((a, b) => (a.approval.createdAt > b.approval.createdAt ? 1 : -1));
    return actionable;
  }

  async findAll(filter: { collectionId?: string; planId?: string }) {
    const qb = this.approvalRepo
      .createQueryBuilder('approval')
      .leftJoinAndSelect('approval.plan', 'plan')
      .leftJoinAndSelect('plan.collection', 'collection')
      .leftJoinAndSelect('approval.planVersion', 'planVersion')
      .leftJoinAndSelect('approval.initiatedBy', 'initiatedBy')
      .leftJoinAndSelect('approval.steps', 'steps')
      .leftJoinAndSelect('steps.decidedBy', 'decidedBy')
      .orderBy('approval.createdAt', 'DESC')
      .addOrderBy('steps.sequence', 'ASC');
    if (filter.planId) qb.andWhere('plan.id = :planId', { planId: filter.planId });
    if (filter.collectionId) qb.andWhere('plan.collectionId = :collectionId', { collectionId: filter.collectionId });
    return qb.getMany();
  }

  async findOne(id: string) {
    const approval = await this.approvalRepo.findOne({
      where: { id },
      relations: ['plan', 'plan.collection', 'plan.createdBy', 'planVersion', 'initiatedBy', 'steps', 'steps.decidedBy'],
    });
    if (!approval) throw new NotFoundException('审批记录不存在');
    approval.steps?.sort((a, b) => a.sequence - b.sequence);
    approval.plan?.phases?.sort((a, b) => a.sequence - b.sequence);
    return approval;
  }

  // 审批决定：步骤状态、审批状态、计划状态与审计记录在同一数据库事务内提交
  async decide(stepId: string, dto: DecisionDto, user: User) {
    return this.dataSource
      .transaction(async (manager) => {
        const step = await manager.findOne(ApprovalStep, {
          where: { id: stepId },
          relations: ['approval', 'approval.plan'],
        });
        if (!step) throw new NotFoundException('审批节点不存在');
        if (step.role !== user.role) {
          throw new ForbiddenException(`该节点由${ROLE_LABELS[step.role]}审批`);
        }
        const approval = step.approval;
        if (!approval || approval.status !== ApprovalStatus.PENDING) {
          throw new BadRequestException('该审批流程已结束');
        }
        if (step.status !== StepStatus.PENDING) {
          throw new BadRequestException('该节点已处理');
        }

        const siblings = await manager.find(ApprovalStep, {
          where: { approvalId: approval.id },
          order: { sequence: 'ASC' },
        });
        const priorOk = siblings
          .filter((s) => s.sequence < step.sequence)
          .every((s) => s.status === StepStatus.APPROVED);
        if (!priorOk) {
          throw new BadRequestException('上一审批节点尚未通过，暂不能处理');
        }

        const now = new Date();
        step.status = dto.decision === 'APPROVED' ? StepStatus.APPROVED : StepStatus.REJECTED;
        step.decidedById = user.id;
        step.comment = dto.comment || null;
        step.decidedAt = now;
        await manager.save(step);

        const plan = await manager.findOne(RestorationPlan, { where: { id: approval.planId } });
        if (!plan) throw new NotFoundException('关联的修复计划不存在');

        const roleLabel = ROLE_LABELS[user.role];

        if (dto.decision === 'REJECTED') {
          approval.status = ApprovalStatus.REJECTED;
          approval.completedAt = now;
          await manager.save(approval);

          plan.status = PlanStatus.REJECTED;
          plan.decidedAt = now;
          await manager.save(plan);

          await this.audit.record(
            {
              entityType: 'APPROVAL',
              entityId: approval.id,
              action: 'APPROVAL_REJECT',
              summary: `${roleLabel}退回第 ${approval.round} 轮审批`,
              detail: { stepId, round: approval.round, comment: dto.comment || null, decider: user.name },
              actor: user,
            },
            manager,
          );
          await this.audit.record(
            {
              entityType: 'PLAN',
              entityId: plan.id,
              action: 'PLAN_REJECTED',
              summary: `修复计划《${plan.title}》被退回（第 ${approval.round} 轮）`,
              detail: { round: approval.round, reason: dto.comment || null },
              actor: user,
            },
            manager,
          );
          return { result: 'REJECTED', approvalId: approval.id, planId: plan.id };
        }

        // 通过：检查是否还有后续节点
        const nextStep = siblings.find((s) => s.sequence > step.sequence && s.status === StepStatus.PENDING);
        await this.audit.record(
          {
            entityType: 'APPROVAL',
            entityId: approval.id,
            action: 'APPROVAL_STEP_APPROVE',
            summary: `${roleLabel}通过第 ${approval.round} 轮审批的节点 ${step.sequence}`,
            detail: { stepId, sequence: step.sequence, round: approval.round, comment: dto.comment || null },
            actor: user,
          },
          manager,
        );

        if (nextStep) {
          // 流转到下一角色，计划保持审批中
          await manager.save(approval);
          return { result: 'FORWARDED', approvalId: approval.id, planId: plan.id, nextRole: nextStep.role };
        }

        // 全部节点通过：审批完成，计划批准
        approval.status = ApprovalStatus.APPROVED;
        approval.completedAt = now;
        await manager.save(approval);

        plan.status = PlanStatus.APPROVED;
        plan.decidedAt = now;
        await manager.save(plan);

        await this.audit.record(
          {
            entityType: 'APPROVAL',
            entityId: approval.id,
            action: 'APPROVAL_APPROVE',
            summary: `第 ${approval.round} 轮审批全部通过`,
            detail: { round: approval.round },
            actor: user,
          },
          manager,
        );
        await this.audit.record(
          {
            entityType: 'PLAN',
            entityId: plan.id,
            action: 'PLAN_APPROVED',
            summary: `修复计划《${plan.title}》获得批准（第 ${approval.round} 轮）`,
            detail: { round: approval.round, approvedAt: now },
            actor: user,
          },
          manager,
        );
        return { result: 'APPROVED', approvalId: approval.id, planId: plan.id };
      })
      .then((result) => result);
  }
}
