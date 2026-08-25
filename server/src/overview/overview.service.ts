import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Collection } from '../database/entities/collection.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { ApprovalStep } from '../database/entities/approval-step.entity';
import { Approval } from '../database/entities/approval.entity';
import { MaterialBatch } from '../database/entities/material-batch.entity';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { EvidenceExport } from '../database/entities/evidence-export.entity';
import { ReviewRecord } from '../database/entities/review-record.entity';
import { AuditLog } from '../database/entities/audit-log.entity';
import { User } from '../database/entities/user.entity';
import { ApprovalStatus, PlanStatus, StepStatus } from '../database/enums';

@Injectable()
export class OverviewService {
  constructor(
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(ApprovalStep)
    private readonly stepRepo: Repository<ApprovalStep>,
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    @InjectRepository(MaterialBatch)
    private readonly batchRepo: Repository<MaterialBatch>,
    @InjectRepository(EnvironmentObservation)
    private readonly envRepo: Repository<EnvironmentObservation>,
    @InjectRepository(EvidenceExport)
    private readonly exportRepo: Repository<EvidenceExport>,
    @InjectRepository(ReviewRecord)
    private readonly reviewRepo: Repository<ReviewRecord>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async stats(user: User) {
    const [totalCollections, totalMaterials, totalObservations, totalExports, newDamageReviews, recentAudits] =
      await Promise.all([
        this.collectionRepo.count(),
        this.batchRepo.count(),
        this.envRepo.count(),
        this.exportRepo.count(),
        this.reviewRepo.count({ where: { newDamageFound: true } }),
        this.auditRepo.find({
          relations: ['actor'],
          order: { createdAt: 'DESC' },
          take: 12,
        }),
      ]);

    const plans = await this.planRepo.find({
      relations: ['collection', 'createdBy'],
      order: { updatedAt: 'DESC' },
      take: 8,
    });

    const plansByStatus: Record<string, number> = {
      [PlanStatus.DRAFT]: 0,
      [PlanStatus.SUBMITTED]: 0,
      [PlanStatus.APPROVED]: 0,
      [PlanStatus.REJECTED]: 0,
    };
    const allPlans = await this.planRepo.find({ select: ['status'] });
    for (const p of allPlans) {
      plansByStatus[p.status] = (plansByStatus[p.status] || 0) + 1;
    }

    // 当前用户待办：角色匹配且轮到本节点（上一节点均已通过）
    const pendingSteps = await this.stepRepo.find({
      where: { status: StepStatus.PENDING, role: user.role },
      relations: ['approval', 'approval.steps'],
    });
    const myPendingCount = pendingSteps.filter((step) => {
      const approval = step.approval;
      if (!approval || approval.status !== ApprovalStatus.PENDING) return false;
      const siblings = [...(approval.steps || [])].sort((a, b) => a.sequence - b.sequence);
      return siblings.filter((s) => s.sequence < step.sequence).every((s) => s.status === StepStatus.APPROVED);
    }).length;

    return {
      totalCollections,
      totalPlans: allPlans.length,
      plansByStatus,
      myPendingCount,
      totalMaterials,
      totalObservations,
      totalExports,
      newDamageReviews,
      recentAudits,
      recentPlans: plans.map((p) => ({
        id: p.id,
        title: p.title,
        status: p.status,
        version: p.version,
        collectionName: p.collection?.name,
        collectionId: p.collectionId,
        createdByName: p.createdBy?.name,
        updatedAt: p.updatedAt,
      })),
    };
  }
}
