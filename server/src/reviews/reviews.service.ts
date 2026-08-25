import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ReviewRecord } from '../database/entities/review-record.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { Approval } from '../database/entities/approval.entity';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { User } from '../database/entities/user.entity';
import { ApprovalStatus, PlanStatus } from '../database/enums';
import { AuditService } from '../common/audit.service';
import { CreateReviewDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(ReviewRecord)
    private readonly reviewRepo: Repository<ReviewRecord>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    @InjectRepository(EnvironmentObservation)
    private readonly envRepo: Repository<EnvironmentObservation>,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateReviewDto, user: User) {
    const plan = await this.planRepo.findOne({ where: { id: dto.planId } });
    if (!plan) throw new NotFoundException('修复计划不存在');
    if (plan.collectionId !== dto.collectionId) {
      throw new BadRequestException('复查计划与藏品不匹配');
    }
    if (plan.status !== PlanStatus.APPROVED) {
      throw new BadRequestException('只能对已批准的修复计划进行复查');
    }

    // 归属校验：关联的环境观测必须全部属于该藏品
    const linkedEnvironmentIds = dto.linkedEnvironmentIds || [];
    if (linkedEnvironmentIds.length) {
      const envs = await this.envRepo.find({ where: { id: In(linkedEnvironmentIds) } });
      if (envs.length !== linkedEnvironmentIds.length) {
        throw new BadRequestException('存在无法识别的环境观测记录');
      }
      const wrong = envs.find((e) => e.collectionId !== dto.collectionId);
      if (wrong) {
        throw new BadRequestException('只能关联该藏品的环境观测记录');
      }
    }

    // 自动关联该计划的全部审批记录，形成复查证据链
    const approvals = await this.approvalRepo.find({ where: { planId: plan.id } });
    const linkedApprovalIds = approvals.map((a) => a.id);

    // 复查引用批准时固化的不可变计划版本（最后一轮通过的审批所对应的快照）
    const approvedApproval = [...approvals]
      .filter((a) => a.status === ApprovalStatus.APPROVED)
      .sort((a, b) => b.round - a.round)[0];

    const review = this.reviewRepo.create({
      collectionId: dto.collectionId,
      planId: dto.planId,
      planVersionId: approvedApproval?.planVersionId || null,
      reviewDate: dto.reviewDate,
      newDamageFound: dto.newDamageFound,
      damageDescription: dto.damageDescription || null,
      conclusion: dto.conclusion,
      linkedEnvironmentIds,
      linkedApprovalIds,
      reviewerId: user.id,
    });
    const saved = await this.reviewRepo.save(review);
    await this.audit.record({
      entityType: 'REVIEW',
      entityId: saved.id,
      action: 'REVIEW_CREATE',
      summary: `登记修复复查：${dto.newDamageFound ? '发现新损伤' : '未发现新损伤'}`,
      detail: {
        collectionId: dto.collectionId,
        planId: dto.planId,
        newDamageFound: dto.newDamageFound,
        approvals: linkedApprovalIds.length,
        environments: (dto.linkedEnvironmentIds || []).length,
      },
      actor: user,
    });
    return this.findOne(saved.id);
  }

  async findAll(collectionId?: string) {
    const where: any = {};
    if (collectionId) where.collectionId = collectionId;
    const reviews = await this.reviewRepo.find({
      where,
      relations: ['reviewer', 'plan', 'planVersion', 'collection'],
      order: { reviewDate: 'DESC' },
    });
    return reviews;
  }

  async findOne(id: string) {
    const review = await this.reviewRepo.findOne({
      where: { id },
      relations: ['reviewer', 'plan', 'plan.collection', 'planVersion', 'collection'],
    });
    if (!review) throw new NotFoundException('复查记录不存在');
    const environments = review.linkedEnvironmentIds?.length
      ? await this.envRepo.find({
          where: { id: In(review.linkedEnvironmentIds) },
          relations: ['observer'],
        })
      : [];
    environments.sort((a, b) => (a.observedAt > b.observedAt ? 1 : -1));
    const approvals = review.linkedApprovalIds?.length
      ? await this.approvalRepo.find({
          where: { id: In(review.linkedApprovalIds) },
          relations: ['steps', 'steps.decidedBy', 'initiatedBy'],
        })
      : [];
    approvals.sort((a, b) => a.round - b.round);
    for (const approval of approvals) {
      approval.steps?.sort((a, b) => a.sequence - b.sequence);
    }
    return { ...review, linkedEnvironments: environments, linkedApprovals: approvals };
  }
}
