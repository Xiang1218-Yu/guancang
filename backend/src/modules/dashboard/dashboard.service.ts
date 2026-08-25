import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Collection,
  RestorationPlan,
  Approval,
  Material,
  OperationLog,
  EnvironmentObservation,
  ConditionAssessment,
  User,
  CollectionStatus,
  PlanStatus,
  ApprovalDecision,
  ApprovalStage,
  UserRole,
} from '../../entities';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    @InjectRepository(Material)
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(OperationLog)
    private readonly logRepo: Repository<OperationLog>,
    @InjectRepository(EnvironmentObservation)
    private readonly envRepo: Repository<EnvironmentObservation>,
    @InjectRepository(ConditionAssessment)
    private readonly assessmentRepo: Repository<ConditionAssessment>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async getStats() {
    const [
      collectionsTotal,
      collectionsActive,
      collectionsUnderRestoration,
      collectionsCompleted,
      plansTotal,
      plansDraft,
      plansSubmitted,
      plansApproved,
      plansInProgress,
      plansCompleted,
      plansRejected,
      plansRevisionRequired,
      approvalsPending,
      materialsTotal,
      recentActivities,
      environmentAlerts,
    ] = await Promise.all([
      this.collectionRepo.count(),
      this.collectionRepo.count({
        where: { status: CollectionStatus.ACTIVE },
      }),
      this.collectionRepo.count({
        where: { status: CollectionStatus.UNDER_RESTORATION },
      }),
      this.collectionRepo.count({
        where: { status: CollectionStatus.COMPLETED },
      }),
      this.planRepo.count(),
      this.planRepo.count({ where: { status: PlanStatus.DRAFT } }),
      this.planRepo.count({ where: { status: PlanStatus.SUBMITTED } }),
      this.planRepo.count({ where: { status: PlanStatus.APPROVED } }),
      this.planRepo.count({ where: { status: PlanStatus.IN_PROGRESS } }),
      this.planRepo.count({ where: { status: PlanStatus.COMPLETED } }),
      this.planRepo.count({ where: { status: PlanStatus.REJECTED } }),
      this.planRepo.count({
        where: { status: PlanStatus.REVISION_REQUIRED },
      }),
      this.approvalRepo.count({
        where: { decision: ApprovalDecision.PENDING },
      }),
      this.materialRepo.count(),
      this.logRepo.find({
        relations: ['operator', 'plan'],
        order: { operatedAt: 'DESC' },
        take: 10,
      }),
      this.envRepo
        .createQueryBuilder('e')
        .where(
          '(e.temperature IS NOT NULL AND (e.temperature < 18 OR e.temperature > 25)) OR (e.humidity IS NOT NULL AND (e.humidity < 45 OR e.humidity > 60))',
        )
        .getCount(),
    ]);

    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [approvedThisMonth, rejectedThisMonth] = await Promise.all([
      this.approvalRepo
        .createQueryBuilder('a')
        .where('a.decision = :decision', {
          decision: ApprovalDecision.APPROVED,
        })
        .andWhere('a.decidedAt >= :start', { start: firstOfMonth })
        .getCount(),
      this.approvalRepo
        .createQueryBuilder('a')
        .where('a.decision = :decision', {
          decision: ApprovalDecision.REJECTED,
        })
        .andWhere('a.decidedAt >= :start', { start: firstOfMonth })
        .getCount(),
    ]);

    const materialsLowStock = await this.materialRepo
      .createQueryBuilder('m')
      .where('m.currentStock < 10')
      .getCount();

    return {
      collections: {
        total: collectionsTotal,
        active: collectionsActive,
        underRestoration: collectionsUnderRestoration,
        completed: collectionsCompleted,
      },
      plans: {
        total: plansTotal,
        draft: plansDraft,
        submitted: plansSubmitted,
        approved: plansApproved,
        inProgress: plansInProgress,
        completed: plansCompleted,
        rejected: plansRejected,
        revisionRequired: plansRevisionRequired,
      },
      approvals: {
        pending: approvalsPending,
        approvedThisMonth,
        rejectedThisMonth,
      },
      materials: {
        total: materialsTotal,
        lowStock: materialsLowStock,
      },
      recentActivities,
      pendingApprovalsCount: approvalsPending,
      environmentAlerts,
    };
  }

  async getMonthlyTrends() {
    const now = new Date();
    const months: {
      month: string;
      newCollections: number;
      completedPlans: number;
      approvals: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;

      const [newCollections, completedPlans, approvals] = await Promise.all([
        this.collectionRepo
          .createQueryBuilder('c')
          .where('c.createdAt >= :start AND c.createdAt < :end', {
            start,
            end,
          })
          .getCount(),
        this.planRepo
          .createQueryBuilder('p')
          .where('p.status = :status', { status: PlanStatus.COMPLETED })
          .andWhere('p.completedDate >= :start AND p.completedDate < :end', {
            start,
            end,
          })
          .getCount(),
        this.approvalRepo
          .createQueryBuilder('a')
          .where('a.decidedAt >= :start AND a.decidedAt < :end', {
            start,
            end,
          })
          .andWhere('a.decision != :pending', {
            pending: ApprovalDecision.PENDING,
          })
          .getCount(),
      ]);

      months.push({ month: label, newCollections, completedPlans, approvals });
    }

    return months;
  }

  async getRoleDashboard(role: string, userId?: string) {
    switch (role) {
      case UserRole.RESTORER: {
        const [myPlans, myActiveTasks] = await Promise.all([
          this.planRepo.find({
            where: { authorId: userId },
            relations: ['collection'],
            order: { updatedAt: 'DESC' },
            take: 10,
          }),
          this.planRepo.count({
            where: {
              authorId: userId,
              status: PlanStatus.IN_PROGRESS,
            },
          }),
        ]);
        return { myPlans, myActiveTasks };
      }

      case UserRole.COLLECTION_MANAGER: {
        const pendingApprovals = await this.approvalRepo.find({
          where: {
            decision: ApprovalDecision.PENDING,
            stage: ApprovalStage.COLLECTION_MANAGER,
          },
          relations: ['plan', 'plan.collection', 'reviewer'],
          order: { requestedAt: 'DESC' },
          take: 10,
        });
        return { pendingApprovals };
      }

      case UserRole.COMMITTEE_MEMBER: {
        const pendingApprovals = await this.approvalRepo.find({
          where: {
            decision: ApprovalDecision.PENDING,
            stage: ApprovalStage.COMMITTEE,
          },
          relations: ['plan', 'plan.collection', 'reviewer'],
          order: { requestedAt: 'DESC' },
          take: 10,
        });
        return { pendingApprovals };
      }

      default:
        return {};
    }
  }
}
