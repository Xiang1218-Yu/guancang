import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Collection,
  RestorationPlan,
  ApprovalRequest,
  MaterialBatch,
  EnvironmentObservation,
  AuditLog,
} from '../entities';
import { ApprovalStatus, CollectionStatus, PlanStatus } from '../common/enums';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Collection) private readonly collections: Repository<Collection>,
    @InjectRepository(RestorationPlan) private readonly plans: Repository<RestorationPlan>,
    @InjectRepository(ApprovalRequest) private readonly approvals: Repository<ApprovalRequest>,
    @InjectRepository(MaterialBatch) private readonly materials: Repository<MaterialBatch>,
    @InjectRepository(EnvironmentObservation)
    private readonly observations: Repository<EnvironmentObservation>,
    @InjectRepository(AuditLog) private readonly audits: Repository<AuditLog>,
  ) {}

  async overview() {
    const [collections, plans, approvals, materials, observations] = await Promise.all([
      this.collections.find(),
      this.plans.find(),
      this.approvals.find({ relations: ['steps', 'plan', 'plan.collection'] }),
      this.materials.count(),
      this.observations.find(),
    ]);

    const collectionStatus: Record<string, number> = {};
    for (const s of Object.values(CollectionStatus)) collectionStatus[s] = 0;
    collections.forEach((c) => (collectionStatus[c.status] = (collectionStatus[c.status] || 0) + 1));

    const planStatus: Record<string, number> = {};
    for (const s of Object.values(PlanStatus)) planStatus[s] = 0;
    plans.forEach((p) => (planStatus[p.status] = (planStatus[p.status] || 0) + 1));

    const pendingApprovals = approvals.filter((a) => a.status === ApprovalStatus.PENDING);
    const recentAudits = await this.audits.find({
      order: { createdAt: 'DESC' },
      take: 10,
    });

    return {
      totals: {
        collections: collections.length,
        plans: plans.length,
        pendingApprovals: pendingApprovals.length,
        materials,
        observations: observations.length,
        outOfRangeObservations: observations.filter((o) => o.outOfRange).length,
      },
      collectionStatus,
      planStatus,
      pendingApprovals: pendingApprovals.map((a) => ({
        id: a.id,
        planId: a.planId,
        planTitle: a.plan?.title,
        collectionName: a.plan?.collection?.name,
        currentStep: a.currentStep,
        currentRole: a.steps?.find((s) => s.sequence === a.currentStep)?.approverRole,
        submittedBy: a.submittedBy,
        createdAt: a.createdAt,
      })),
      recentActivity: recentAudits,
    };
  }
}
