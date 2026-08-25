import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Collection,
  RestorationPlan,
  RestorationStep,
  Approval,
  AuditLog,
  OperationLog,
  MaterialUsage,
  Material,
  EnvironmentObservation,
  ConditionAssessment,
  CollectionImage,
} from '../../entities';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class EvidenceService {
  constructor(
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(RestorationStep)
    private readonly stepRepo: Repository<RestorationStep>,
    @InjectRepository(Approval)
    private readonly approvalRepo: Repository<Approval>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepo: Repository<AuditLog>,
    @InjectRepository(OperationLog)
    private readonly operationLogRepo: Repository<OperationLog>,
    @InjectRepository(MaterialUsage)
    private readonly materialUsageRepo: Repository<MaterialUsage>,
    @InjectRepository(Material)
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(EnvironmentObservation)
    private readonly envObsRepo: Repository<EnvironmentObservation>,
    @InjectRepository(ConditionAssessment)
    private readonly assessmentRepo: Repository<ConditionAssessment>,
    @InjectRepository(CollectionImage)
    private readonly imageRepo: Repository<CollectionImage>,
    private readonly storageService: StorageService,
  ) {}

  async getCollectionEvidence(collectionId: string) {
    const collection = await this.collectionRepo
      .createQueryBuilder('collection')
      .leftJoinAndSelect('collection.manager', 'manager')
      .where('collection.id = :id', { id: collectionId })
      .getOne();

    if (!collection) {
      throw new NotFoundException('藏品不存在');
    }

    const [imagesRaw, assessments, plans, envObservations] = await Promise.all([
      this.imageRepo.find({
        where: { collectionId },
        order: { createdAt: 'ASC' },
      }),
      this.assessmentRepo
        .createQueryBuilder('assessment')
        .leftJoinAndSelect('assessment.assessor', 'assessor')
        .where('assessment.collectionId = :collectionId', { collectionId })
        .orderBy('assessment.assessmentDate', 'ASC')
        .getMany(),
      this.getPlansWithRelations(collectionId),
      this.envObsRepo
        .createQueryBuilder('env')
        .leftJoinAndSelect('env.observer', 'observer')
        .where('env.collectionId = :collectionId', { collectionId })
        .orderBy('env.observedAt', 'ASC')
        .getMany(),
    ]);

    const images = this.storageService.resignImages(imagesRaw);

    const timeline = this.buildCollectionTimeline(
      collection,
      images,
      assessments,
      plans,
      envObservations,
    );

    return {
      collection,
      images,
      assessments,
      plans,
      environmentObservations: envObservations,
      timeline,
    };
  }

  async getPlanEvidence(planId: string) {
    const plan = await this.planRepo
      .createQueryBuilder('plan')
      .leftJoinAndSelect('plan.collection', 'collection')
      .leftJoinAndSelect('plan.author', 'author')
      .where('plan.id = :id', { id: planId })
      .getOne();

    if (!plan) {
      throw new NotFoundException('修复计划不存在');
    }

    const [steps, approvals, operationLogs, materialUsages] = await Promise.all([
      this.stepRepo.find({
        where: { planId },
        order: { orderIndex: 'ASC' },
      }),
      this.approvalRepo
        .createQueryBuilder('approval')
        .leftJoinAndSelect('approval.reviewer', 'reviewer')
        .leftJoinAndSelect('approval.auditLogs', 'auditLogs')
        .leftJoinAndSelect('auditLogs.actor', 'actor')
        .where('approval.planId = :planId', { planId })
        .orderBy('approval.requestedAt', 'ASC')
        .addOrderBy('auditLogs.timestamp', 'ASC')
        .getMany(),
      this.operationLogRepo
        .createQueryBuilder('opLog')
        .leftJoinAndSelect('opLog.operator', 'operator')
        .leftJoinAndSelect('opLog.step', 'step')
        .where('opLog.planId = :planId', { planId })
        .orderBy('opLog.operatedAt', 'ASC')
        .getMany(),
      this.materialUsageRepo
        .createQueryBuilder('mu')
        .leftJoinAndSelect('mu.material', 'material')
        .leftJoinAndSelect('mu.step', 'step')
        .where('mu.planId = :planId', { planId })
        .orderBy('mu.usedAt', 'ASC')
        .getMany(),
    ]);

    const startTime = plan.startDate ?? plan.createdAt;
    const endTime = plan.completedDate ?? plan.expectedEndDate ?? new Date();
    const environmentObservations = await this.envObsRepo
      .createQueryBuilder('env')
      .leftJoinAndSelect('env.observer', 'observer')
      .where('env.collectionId = :collectionId', {
        collectionId: plan.collectionId,
      })
      .andWhere('env.observedAt >= :startTime', { startTime })
      .andWhere('env.observedAt <= :endTime', { endTime })
      .orderBy('env.observedAt', 'ASC')
      .getMany();

    const timeline = this.buildPlanTimeline(
      plan,
      steps,
      approvals,
      operationLogs,
      materialUsages,
      environmentObservations,
    );

    return {
      plan,
      steps,
      approvals,
      operationLogs,
      materialUsages,
      environmentObservations,
      timeline,
    };
  }

  async getAuditTrail(planId: string) {
    const plan = await this.planRepo.findOne({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException('修复计划不存在');
    }

    const [auditLogs, operationLogs] = await Promise.all([
      this.auditLogRepo
        .createQueryBuilder('auditLog')
        .leftJoinAndSelect('auditLog.actor', 'actor')
        .leftJoinAndSelect('auditLog.approval', 'approval')
        .where('auditLog.planId = :planId', { planId })
        .orderBy('auditLog.timestamp', 'ASC')
        .getMany(),
      this.operationLogRepo
        .createQueryBuilder('opLog')
        .leftJoinAndSelect('opLog.operator', 'operator')
        .leftJoinAndSelect('opLog.step', 'step')
        .where('opLog.planId = :planId', { planId })
        .orderBy('opLog.operatedAt', 'ASC')
        .getMany(),
    ]);

    const merged = [
      ...auditLogs.map((log) => ({
        type: 'audit',
        timestamp: log.timestamp,
        data: log,
      })),
      ...operationLogs.map((log) => ({
        type: 'operation',
        timestamp: log.operatedAt,
        data: log,
      })),
    ].sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );

    return merged;
  }

  private async getPlansWithRelations(collectionId: string) {
    const plans = await this.planRepo
      .createQueryBuilder('plan')
      .leftJoinAndSelect('plan.author', 'author')
      .where('plan.collectionId = :collectionId', { collectionId })
      .orderBy('plan.createdAt', 'ASC')
      .getMany();

    if (plans.length === 0) return plans;

    const planIds = plans.map((p) => p.id);

    const [stepsMap, approvalsMap, opLogsMap, muMap] = await Promise.all([
      this.stepRepo
        .createQueryBuilder('step')
        .where('step.planId IN (:...planIds)', { planIds })
        .orderBy('step.orderIndex', 'ASC')
        .getMany()
        .then((steps) => this.groupBy(steps, 'planId')),
      this.approvalRepo
        .createQueryBuilder('approval')
        .leftJoinAndSelect('approval.reviewer', 'reviewer')
        .leftJoinAndSelect('approval.auditLogs', 'auditLogs')
        .leftJoinAndSelect('auditLogs.actor', 'actor')
        .where('approval.planId IN (:...planIds)', { planIds })
        .orderBy('approval.requestedAt', 'ASC')
        .addOrderBy('auditLogs.timestamp', 'ASC')
        .getMany()
        .then((approvals) => this.groupBy(approvals, 'planId')),
      this.operationLogRepo
        .createQueryBuilder('opLog')
        .leftJoinAndSelect('opLog.operator', 'operator')
        .leftJoinAndSelect('opLog.step', 'step')
        .where('opLog.planId IN (:...planIds)', { planIds })
        .orderBy('opLog.operatedAt', 'ASC')
        .getMany()
        .then((logs) => this.groupBy(logs, 'planId')),
      this.materialUsageRepo
        .createQueryBuilder('mu')
        .leftJoinAndSelect('mu.material', 'material')
        .leftJoinAndSelect('mu.step', 'step')
        .where('mu.planId IN (:...planIds)', { planIds })
        .orderBy('mu.usedAt', 'ASC')
        .getMany()
        .then((usages) => this.groupBy(usages, 'planId')),
    ]);

    return plans.map((plan) => ({
      ...plan,
      steps: stepsMap.get(plan.id) ?? [],
      approvals: approvalsMap.get(plan.id) ?? [],
      operationLogs: opLogsMap.get(plan.id) ?? [],
      materialUsages: muMap.get(plan.id) ?? [],
    }));
  }

  private groupBy<T>(items: T[], key: keyof T): Map<string, T[]> {
    const map = new Map<string, T[]>();
    for (const item of items) {
      const k = String(item[key]);
      if (!map.has(k)) {
        map.set(k, []);
      }
      map.get(k)!.push(item);
    }
    return map;
  }

  private buildCollectionTimeline(
    collection: Collection,
    images: CollectionImage[],
    assessments: ConditionAssessment[],
    plans: any[],
    envObservations: EnvironmentObservation[],
  ) {
    const events: Array<{
      timestamp: Date;
      type: string;
      description: string;
      reference?: any;
    }> = [];

    events.push({
      timestamp: collection.createdAt,
      type: 'collection_created',
      description: `藏品 ${collection.accessionNumber} 建档`,
      reference: { collectionId: collection.id },
    });

    for (const img of images) {
      events.push({
        timestamp: img.createdAt,
        type: 'image_uploaded',
        description: `上传影像: ${img.originalName}`,
        reference: { imageId: img.id, imageType: img.imageType },
      });
    }

    for (const assessment of assessments) {
      events.push({
        timestamp: assessment.assessmentDate,
        type: 'condition_assessment',
        description: `状况评估: ${assessment.summary}`,
        reference: {
          assessmentId: assessment.id,
          severity: assessment.overallSeverity,
        },
      });
    }

    for (const plan of plans) {
      events.push({
        timestamp: plan.createdAt,
        type: 'plan_created',
        description: `修复计划创建: ${plan.title}`,
        reference: { planId: plan.id, version: plan.version },
      });

      if (plan.startDate) {
        events.push({
          timestamp: plan.startDate,
          type: 'plan_started',
          description: `修复计划开始: ${plan.title}`,
          reference: { planId: plan.id },
        });
      }

      for (const step of plan.steps ?? []) {
        if (step.startedAt) {
          events.push({
            timestamp: step.startedAt,
            type: 'step_started',
            description: `步骤开始: ${step.title}`,
            reference: { stepId: step.id, planId: plan.id },
          });
        }
        if (step.completedAt) {
          events.push({
            timestamp: step.completedAt,
            type: 'step_completed',
            description: `步骤完成: ${step.title}`,
            reference: { stepId: step.id, planId: plan.id },
          });
        }
      }

      for (const approval of plan.approvals ?? []) {
        events.push({
          timestamp: approval.requestedAt,
          type: 'approval_requested',
          description: `审批发起: ${approval.stage}`,
          reference: { approvalId: approval.id, planId: plan.id },
        });
        if (approval.decidedAt) {
          events.push({
            timestamp: approval.decidedAt,
            type: 'approval_decided',
            description: `审批${approval.decision}: ${approval.stage}`,
            reference: { approvalId: approval.id, planId: plan.id },
          });
        }
      }

      for (const opLog of plan.operationLogs ?? []) {
        events.push({
          timestamp: opLog.operatedAt,
          type: 'operation',
          description: opLog.description,
          reference: {
            operationLogId: opLog.id,
            operationType: opLog.operationType,
          },
        });
      }

      for (const mu of plan.materialUsages ?? []) {
        events.push({
          timestamp: mu.usedAt,
          type: 'material_usage',
          description: `材料使用: ${mu.material?.name ?? mu.materialId}`,
          reference: { materialUsageId: mu.id, planId: plan.id },
        });
      }

      if (plan.completedDate) {
        events.push({
          timestamp: plan.completedDate,
          type: 'plan_completed',
          description: `修复计划完成: ${plan.title}`,
          reference: { planId: plan.id },
        });
      }
    }

    for (const env of envObservations) {
      events.push({
        timestamp: env.observedAt,
        type: 'environment_observation',
        description: `环境观测: ${env.observationLocation ?? '未标注位置'}`,
        reference: { observationId: env.id },
      });
    }

    return events.sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );
  }

  private buildPlanTimeline(
    plan: RestorationPlan,
    steps: RestorationStep[],
    approvals: Approval[],
    operationLogs: OperationLog[],
    materialUsages: MaterialUsage[],
    envObservations: EnvironmentObservation[],
  ) {
    const events: Array<{
      timestamp: Date;
      type: string;
      description: string;
      reference?: any;
    }> = [];

    events.push({
      timestamp: plan.createdAt,
      type: 'plan_created',
      description: `修复计划创建: ${plan.title}`,
      reference: { planId: plan.id, version: plan.version },
    });

    if (plan.startDate) {
      events.push({
        timestamp: plan.startDate,
        type: 'plan_started',
        description: `修复计划开始`,
        reference: { planId: plan.id },
      });
    }

    for (const step of steps) {
      if (step.startedAt) {
        events.push({
          timestamp: step.startedAt,
          type: 'step_started',
          description: `步骤开始: ${step.title}`,
          reference: { stepId: step.id },
        });
      }
      if (step.completedAt) {
        events.push({
          timestamp: step.completedAt,
          type: 'step_completed',
          description: `步骤完成: ${step.title}`,
          reference: { stepId: step.id },
        });
      }
    }

    for (const approval of approvals) {
      events.push({
        timestamp: approval.requestedAt,
        type: 'approval_requested',
        description: `审批发起: ${approval.stage}`,
        reference: { approvalId: approval.id },
      });
      if (approval.decidedAt) {
        events.push({
          timestamp: approval.decidedAt,
          type: 'approval_decided',
          description: `审批${approval.decision}: ${approval.stage}`,
          reference: { approvalId: approval.id },
        });
      }
      for (const auditLog of approval.auditLogs ?? []) {
        events.push({
          timestamp: auditLog.timestamp,
          type: 'audit_log',
          description: auditLog.description,
          reference: { auditLogId: auditLog.id, action: auditLog.action },
        });
      }
    }

    for (const opLog of operationLogs) {
      events.push({
        timestamp: opLog.operatedAt,
        type: 'operation',
        description: opLog.description,
        reference: {
          operationLogId: opLog.id,
          operationType: opLog.operationType,
        },
      });
    }

    for (const mu of materialUsages) {
      events.push({
        timestamp: mu.usedAt,
        type: 'material_usage',
        description: `材料使用: ${mu.material?.name ?? mu.materialId}`,
        reference: { materialUsageId: mu.id },
      });
    }

    for (const env of envObservations) {
      events.push({
        timestamp: env.observedAt,
        type: 'environment_observation',
        description: `环境观测: ${env.observationLocation ?? '未标注位置'}`,
        reference: { observationId: env.id },
      });
    }

    if (plan.completedDate) {
      events.push({
        timestamp: plan.completedDate,
        type: 'plan_completed',
        description: `修复计划完成`,
        reference: { planId: plan.id },
      });
    }

    return events.sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );
  }
}
