import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  ApprovalRequest,
  ApprovalStep,
  RestorationPlan,
  Collection,
} from '../entities';
import { DecisionDto } from './dto';
import { AuditService } from '../audit/audit.service';
import {
  ApprovalDecision,
  ApprovalStatus,
  AuditAction,
  CollectionStatus,
  PlanStatus,
  UserRole,
} from '../common/enums';
import { AuthUser } from '../common/current-user.decorator';

@Injectable()
export class ApprovalsService {
  constructor(
    @InjectRepository(ApprovalRequest) private readonly requests: Repository<ApprovalRequest>,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  /** 审批队列：可按角色/状态过滤 */
  async queue(role?: UserRole, status?: ApprovalStatus) {
    const qb = this.requests
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.steps', 'steps')
      .leftJoinAndSelect('r.plan', 'plan')
      .leftJoinAndSelect('plan.collection', 'collection')
      .orderBy('r.createdAt', 'DESC')
      .addOrderBy('steps.sequence', 'ASC');
    if (status) qb.andWhere('r.status = :status', { status });
    const list = await qb.getMany();
    if (!role) return list;
    // 仅返回该角色当前待处理（当前步骤角色匹配且 pending）的审批单
    return list.filter((r) => {
      if (r.status !== ApprovalStatus.PENDING) return role === UserRole.ADMIN ? true : false;
      const current = r.steps.find((s) => s.sequence === r.currentStep);
      return current && current.approverRole === role;
    });
  }

  async findOne(id: string) {
    const r = await this.requests.findOne({
      where: { id },
      relations: ['steps', 'plan', 'plan.collection'],
    });
    if (!r) throw new NotFoundException('审批单不存在');
    r.steps.sort((a, b) => a.sequence - b.sequence);
    return r;
  }

  /**
   * 处理一步审批决定。所有状态变更（审批步骤、审批单、计划、藏品）与审计记录
   * 在同一数据库事务中提交，保证证据一致性。
   */
  async decide(requestId: string, dto: DecisionDto, actor: AuthUser) {
    if (dto.decision === ApprovalDecision.PENDING) {
      throw new BadRequestException('无效的审批决定');
    }

    return this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(ApprovalRequest, {
        where: { id: requestId },
        relations: ['steps'],
      });
      if (!request) throw new NotFoundException('审批单不存在');
      if (request.status !== ApprovalStatus.PENDING) {
        throw new BadRequestException('该审批单已结束，无法再处理');
      }
      request.steps.sort((a, b) => a.sequence - b.sequence);
      const step = request.steps.find((s) => s.sequence === request.currentStep);
      if (!step) throw new BadRequestException('找不到当前审批步骤');

      // 角色校验：管理员可代任意角色处理
      if (actor.role !== UserRole.ADMIN && actor.role !== step.approverRole) {
        throw new ForbiddenException(
          `当前步骤需由「${step.approverRole}」角色处理`,
        );
      }
      if (step.decision !== ApprovalDecision.PENDING) {
        throw new BadRequestException('该步骤已处理');
      }

      step.decision = dto.decision;
      step.comment = dto.comment;
      step.decidedBy = actor?.displayName;
      step.decidedAt = new Date();
      await manager.save(step);

      const plan = await manager.findOne(RestorationPlan, {
        where: { id: request.planId },
      });
      const collection = plan
        ? await manager.findOne(Collection, { where: { id: plan.collectionId } })
        : null;

      let outcome = '';
      if (dto.decision === ApprovalDecision.REJECT) {
        request.status = ApprovalStatus.REJECTED;
        if (plan) plan.status = PlanStatus.REJECTED;
        if (collection) collection.status = CollectionStatus.PLANNING;
        outcome = 'rejected';
      } else if (dto.decision === ApprovalDecision.RETURN) {
        request.status = ApprovalStatus.RETURNED;
        if (plan) plan.status = PlanStatus.RETURNED;
        if (collection) collection.status = CollectionStatus.PLANNING;
        outcome = 'returned';
      } else {
        // approve
        const next = request.steps.find(
          (s) => s.sequence === request.currentStep + 1,
        );
        if (next) {
          request.currentStep += 1;
          outcome = 'advanced';
        } else {
          request.status = ApprovalStatus.APPROVED;
          if (plan) plan.status = PlanStatus.APPROVED;
          if (collection) collection.status = CollectionStatus.RESTORING;
          outcome = 'approved';
        }
      }

      await manager.save(request);
      if (plan) await manager.save(plan);
      if (collection) await manager.save(collection);

      await this.audit.recordWithManager(manager, {
        action: AuditAction.APPROVAL_DECISION,
        entityType: 'approval',
        entityId: request.id,
        actor,
        metadata: {
          planId: request.planId,
          planVersion: request.planVersion,
          stepSequence: step.sequence,
          approverRole: step.approverRole,
          decision: dto.decision,
          comment: dto.comment,
          outcome,
        },
      });

      const fresh = await manager.findOne(ApprovalRequest, {
        where: { id: requestId },
        relations: ['steps', 'plan', 'plan.collection'],
      });
      fresh.steps.sort((a, b) => a.sequence - b.sequence);
      return fresh;
    });
  }

  /** 某藏品的全部审批历史（复查时回溯） */
  async historyByCollection(collectionId: string) {
    const qb = this.requests
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.steps', 'steps')
      .leftJoin('r.plan', 'plan')
      .where('plan.collectionId = :cid', { cid: collectionId })
      .orderBy('r.createdAt', 'DESC')
      .addOrderBy('steps.sequence', 'ASC');
    return qb.getMany();
  }
}
