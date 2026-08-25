import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  Approval,
  ApprovalDecision,
  ApprovalStage,
  AuditLog,
  AuditAction,
  RestorationPlan,
  PlanStatus,
  UserRole,
} from '../../entities';

@Injectable()
export class ApprovalsService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async getQueue(
    stage?: ApprovalStage,
    page = 1,
    pageSize = 20,
  ) {
    const qb = this.dataSource
      .getRepository(Approval)
      .createQueryBuilder('approval')
      .leftJoinAndSelect('approval.plan', 'plan')
      .leftJoinAndSelect('plan.collection', 'collection')
      .leftJoinAndSelect('approval.reviewer', 'reviewer')
      .where('approval.decision = :decision', { decision: ApprovalDecision.PENDING })
      .orderBy('approval.requestedAt', 'DESC');

    if (stage) {
      qb.andWhere('approval.stage = :stage', { stage });
    }

    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getApprovalsByPlan(planId: string) {
    return this.dataSource.getRepository(Approval).find({
      where: { planId },
      relations: ['reviewer', 'auditLogs', 'auditLogs.actor'],
      order: { requestedAt: 'ASC' },
    });
  }

  async getApprovalById(id: string) {
    const approval = await this.dataSource.getRepository(Approval).findOne({
      where: { id },
      relations: ['plan', 'plan.collection', 'reviewer', 'auditLogs', 'auditLogs.actor'],
    });
    if (!approval) throw new NotFoundException('审批记录不存在');
    return approval;
  }

  async requestApproval(
    planId: string,
    userId: string,
    ipAddress: string,
    userAgent: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(RestorationPlan, {
        where: { id: planId },
      });
      if (!plan) throw new NotFoundException('修复计划不存在');

      if (plan.status !== PlanStatus.DRAFT && plan.status !== PlanStatus.REVISION_REQUIRED) {
        throw new BadRequestException('只有草稿或待修改的计划才能发起审批');
      }

      const existing = await manager.findOne(Approval, {
        where: { planId, decision: ApprovalDecision.PENDING },
      });
      if (existing) throw new BadRequestException('该计划已有待处理的审批');

      const previousStatus = plan.status;
      plan.status = PlanStatus.SUBMITTED;
      await manager.save(plan);

      const approval = manager.create(Approval, {
        planId,
        stage: ApprovalStage.COLLECTION_MANAGER,
        decision: ApprovalDecision.PENDING,
        round: 1,
      });
      await manager.save(approval);

      const auditLog = manager.create(AuditLog, {
        action: AuditAction.APPROVAL_REQUESTED,
        description: `发起 ${ApprovalStage.COLLECTION_MANAGER} 阶段审批`,
        approvalId: approval.id,
        planId,
        actorId: userId,
        ipAddress,
        userAgent,
        previousState: { planStatus: previousStatus },
        newState: { planStatus: PlanStatus.SUBMITTED, approvalStage: ApprovalStage.COLLECTION_MANAGER },
      });
      await manager.save(auditLog);

      return manager.findOne(Approval, {
        where: { id: approval.id },
        relations: ['plan', 'reviewer'],
      });
    });
  }

  private validateStageRole(stage: ApprovalStage, roles: UserRole[]): void {
    if (roles.includes(UserRole.ADMIN)) return;

    const requiredRoles: Record<ApprovalStage, UserRole[]> = {
      [ApprovalStage.COLLECTION_MANAGER]: [UserRole.COLLECTION_MANAGER],
      [ApprovalStage.COMMITTEE]: [UserRole.COMMITTEE_MEMBER],
      [ApprovalStage.FINAL]: [UserRole.COMMITTEE_MEMBER],
    };

    const allowed = requiredRoles[stage];
    const hasRole = roles.some((r) => allowed.includes(r));
    if (!hasRole) {
      throw new ForbiddenException(
        `当前角色无权审批 ${stage} 阶段，需要 ${allowed.join(' 或 ')} 角色`,
      );
    }
  }

  async decide(
    id: string,
    decision: ApprovalDecision,
    comments: string | undefined,
    conditions: string | undefined,
    userId: string,
    userRoles: UserRole[],
    ipAddress: string,
    userAgent: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const approval = await manager.findOne(Approval, {
        where: { id },
        relations: ['plan'],
      });
      if (!approval) throw new NotFoundException('审批记录不存在');
      if (approval.decision !== ApprovalDecision.PENDING) {
        throw new BadRequestException('该审批已处理');
      }

      this.validateStageRole(approval.stage, userRoles);

      const plan = approval.plan;
      const previousApprovalState = {
        decision: approval.decision,
        stage: approval.stage,
        comments: approval.comments,
        conditions: approval.conditions,
        reviewerId: approval.reviewerId,
      };
      const previousPlanStatus = plan.status;

      approval.decision = decision;
      approval.comments = comments ?? undefined;
      approval.conditions = conditions ?? undefined;
      approval.reviewerId = userId;
      approval.decidedAt = new Date();
      await manager.save(approval);

      let planStatusChanged = false;
      let newPlanStatus = previousPlanStatus;

      if (decision === ApprovalDecision.APPROVED) {
        if (approval.stage === ApprovalStage.COLLECTION_MANAGER) {
          const nextApproval = manager.create(Approval, {
            planId: approval.planId,
            stage: ApprovalStage.COMMITTEE,
            decision: ApprovalDecision.PENDING,
            round: approval.round + 1,
          });
          await manager.save(nextApproval);

          const stageNames: Record<string, string> = {
            [ApprovalStage.COLLECTION_MANAGER]: '藏品管理员初审',
            [ApprovalStage.COMMITTEE]: '学术委员会审议',
            [ApprovalStage.FINAL]: '最终审定',
          };

          await manager.save(
            manager.create(AuditLog, {
              action: AuditAction.STATUS_CHANGED,
              description: `审批阶段从「${stageNames[ApprovalStage.COLLECTION_MANAGER]}」推进至「${stageNames[ApprovalStage.COMMITTEE]}」`,
              approvalId: nextApproval.id,
              planId: approval.planId,
              actorId: userId,
              ipAddress,
              userAgent,
              previousState: { planStatus: previousPlanStatus, approvalStage: ApprovalStage.COLLECTION_MANAGER },
              newState: { planStatus: previousPlanStatus, approvalStage: ApprovalStage.COMMITTEE },
            }),
          );
        } else if (approval.stage === ApprovalStage.COMMITTEE) {
          const nextApproval = manager.create(Approval, {
            planId: approval.planId,
            stage: ApprovalStage.FINAL,
            decision: ApprovalDecision.PENDING,
            round: approval.round,
          });
          await manager.save(nextApproval);
        } else if (approval.stage === ApprovalStage.FINAL) {
          plan.status = PlanStatus.APPROVED;
          newPlanStatus = PlanStatus.APPROVED;
          planStatusChanged = true;
          await manager.save(plan);
        }
      } else if (decision === ApprovalDecision.REJECTED) {
        plan.status = PlanStatus.REJECTED;
        newPlanStatus = PlanStatus.REJECTED;
        planStatusChanged = true;
        await manager.save(plan);
      } else if (decision === ApprovalDecision.RETURNED_FOR_REVISION) {
        plan.status = PlanStatus.REVISION_REQUIRED;
        newPlanStatus = PlanStatus.REVISION_REQUIRED;
        planStatusChanged = true;
        await manager.save(plan);
      }

      let auditAction: AuditAction;
      let description: string;
      if (decision === ApprovalDecision.APPROVED) {
        auditAction = AuditAction.APPROVAL_GRANTED;
        description = `${approval.stage} 阶段审批通过`;
      } else if (decision === ApprovalDecision.REJECTED) {
        auditAction = AuditAction.APPROVAL_REJECTED;
        description = `${approval.stage} 阶段审批拒绝`;
      } else {
        auditAction = AuditAction.APPROVAL_RETURNED;
        description = `${approval.stage} 阶段审批退回修改`;
      }

      await manager.save(
        manager.create(AuditLog, {
          action: auditAction,
          description,
          approvalId: approval.id,
          planId: approval.planId,
          actorId: userId,
          ipAddress,
          userAgent,
          previousState: {
            ...previousApprovalState,
            planStatus: previousPlanStatus,
          },
          newState: {
            decision,
            stage: approval.stage,
            comments: approval.comments,
            conditions: approval.conditions,
            reviewerId: userId,
            planStatus: newPlanStatus,
          },
        }),
      );

      if (planStatusChanged) {
        await manager.save(
          manager.create(AuditLog, {
            action: AuditAction.STATUS_CHANGED,
            description: `计划状态从 ${previousPlanStatus} 变更为 ${newPlanStatus}`,
            approvalId: approval.id,
            planId: approval.planId,
            actorId: userId,
            ipAddress,
            userAgent,
            previousState: { status: previousPlanStatus },
            newState: { status: newPlanStatus },
          }),
        );
      }

      return manager.findOne(Approval, {
        where: { id: approval.id },
        relations: ['plan', 'plan.collection', 'reviewer', 'auditLogs'],
      });
    });
  }

  async getAuditTrail(planId: string) {
    return this.dataSource.getRepository(AuditLog).find({
      where: { planId },
      relations: ['actor', 'approval'],
      order: { timestamp: 'ASC' },
    });
  }
}
