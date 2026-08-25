import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { EvidenceExport } from '../../entities/evidence-export.entity';
import { Artifact } from '../../entities/artifact.entity';
import { InspectionImage } from '../../entities/inspection-image.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { OperationLog } from '../../entities/operation-log.entity';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { CreateEvidenceExportDto } from './dto/evidence-export.dto';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

@Injectable()
export class EvidenceService {
  constructor(
    @InjectRepository(EvidenceExport)
    private readonly exports: Repository<EvidenceExport>,
    @InjectRepository(Artifact)
    private readonly artifacts: Repository<Artifact>,
    @InjectRepository(InspectionImage)
    private readonly images: Repository<InspectionImage>,
    @InjectRepository(ConditionReport)
    private readonly reports: Repository<ConditionReport>,
    @InjectRepository(RestorationPlan)
    private readonly plans: Repository<RestorationPlan>,
    @InjectRepository(PlanStage)
    private readonly stages: Repository<PlanStage>,
    @InjectRepository(PlanMaterial)
    private readonly planMaterials: Repository<PlanMaterial>,
    @InjectRepository(OperationLog)
    private readonly operationLogs: Repository<OperationLog>,
    @InjectRepository(ApprovalTask)
    private readonly tasks: Repository<ApprovalTask>,
    @InjectRepository(ApprovalStep)
    private readonly approvalSteps: Repository<ApprovalStep>,
    @InjectRepository(EnvironmentReading)
    private readonly readings: Repository<EnvironmentReading>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  /**
   * 生成藏品完整证据链 JSON，上传 S3 并落库导出记录 + 审计（事务）
   */
  async create(user: AuthUser, dto: CreateEvidenceExportDto): Promise<EvidenceExport> {
    const artifact = await this.artifacts.findOne({ where: { id: dto.artifactId } });
    if (!artifact) throw new NotFoundException('藏品不存在');

    // 圈定计划范围：指定 planId 时只含该计划
    const planWhere: Record<string, unknown> = { artifactId: dto.artifactId };
    if (dto.planId) planWhere.id = dto.planId;
    const plans = await this.plans.find({ where: planWhere, order: { version: 'ASC' } });
    if (dto.planId && plans.length === 0) {
      throw new BadRequestException('计划不存在或不属于该藏品');
    }
    const planIds = plans.map((p) => p.id);

    // 计划明细：阶段、用料（含批次信息）、操作日志
    const stages = planIds.length
      ? await this.stages.find({ where: { planId: In(planIds) }, order: { sequence: 'ASC' } })
      : [];
    const materials = planIds.length ? await this.materialsWithBatch(planIds) : [];
    const operationLogs = planIds.length
      ? await this.operationLogs.find({ where: { planId: In(planIds) }, order: { createdAt: 'ASC' } })
      : [];

    const approvalTasks = planIds.length
      ? await this.tasks.find({ where: { planId: In(planIds) }, order: { createdAt: 'ASC' } })
      : [];
    const taskIds = approvalTasks.map((t) => t.id);
    const steps = taskIds.length
      ? await this.approvalSteps.find({ where: { taskId: In(taskIds) }, order: { stepOrder: 'ASC' } })
      : [];

    const images = await this.images.find({
      where: { artifactId: dto.artifactId },
      order: { createdAt: 'ASC' },
    });
    const conditionReports = await this.reports.find({
      where: { artifactId: dto.artifactId },
      order: { createdAt: 'ASC' },
    });
    const environmentReadings = await this.readings.find({
      where: { artifactId: dto.artifactId },
      order: { observedAt: 'ASC' },
      take: 500,
    });
    // 审计范围：该藏品 + 关联计划 + 关联审批任务
    const auditLogs = await this.audit.findByEntityIds([dto.artifactId, ...planIds, ...taskIds]);

    // 汇总证据链
    const evidence = {
      generatedAt: new Date().toISOString(),
      artifact,
      images,
      conditionReports,
      plans: plans.map((p) => ({
        ...p,
        stages: stages.filter((s) => s.planId === p.id),
        materials: materials.filter((m) => m.planId === p.id),
        operationLogs: operationLogs.filter((l) => l.planId === p.id),
      })),
      approvalTasks: approvalTasks.map((t) => ({
        ...t,
        steps: steps.filter((s) => s.taskId === t.id),
      })),
      environmentReadings,
      auditLogs,
    };

    const objectKey = `exports/${dto.artifactId}/${Date.now()}.json`;
    await this.storage.putObject(
      objectKey,
      Buffer.from(JSON.stringify(evidence, null, 2), 'utf-8'),
      'application/json',
    );

    return this.dataSource.transaction(async (manager) => {
      const record = await manager.save(
        manager.create(EvidenceExport, {
          artifactId: dto.artifactId,
          planId: dto.planId,
          requestedById: user.sub,
          requestedByName: user.displayName,
          objectKey,
        }),
      );
      await this.audit.record(manager, {
        entityType: 'Artifact',
        entityId: dto.artifactId,
        action: 'EVIDENCE_EXPORT',
        actor: user,
        detail: { exportId: record.id, planId: dto.planId ?? null, objectKey },
      });
      return record;
    });
  }

  /** 导出记录列表，补充藏品名称与计划标题 */
  async list(artifactId?: string) {
    const rows = await this.exports.find({
      where: artifactId ? { artifactId } : {},
      order: { createdAt: 'DESC' },
    });
    if (!rows.length) return rows;
    const artifactIds = [...new Set(rows.map((r) => r.artifactId))];
    const planIds = [...new Set(rows.map((r) => r.planId).filter((v): v is string => !!v))];
    const [artifacts, plans] = await Promise.all([
      this.artifacts.find({ where: { id: In(artifactIds) } }),
      planIds.length ? this.plans.find({ where: { id: In(planIds) } }) : Promise.resolve([]),
    ]);
    const artifactMap = new Map(artifacts.map((a) => [a.id, a.name]));
    const planMap = new Map(plans.map((p) => [p.id, p.title]));
    return rows.map((r) => ({
      ...r,
      artifactName: artifactMap.get(r.artifactId) ?? null,
      planTitle: r.planId ? (planMap.get(r.planId) ?? null) : null,
    }));
  }

  /** 生成预签名下载地址（15 分钟有效） */
  async getDownloadUrl(id: string): Promise<string> {
    const record = await this.exports.findOne({ where: { id } });
    if (!record) throw new NotFoundException('导出记录不存在');
    return this.storage.getPresignedUrl(record.objectKey, 900);
  }

  /** 用料联出批次信息（供证据链聚合） */
  private async materialsWithBatch(planIds: string[]) {
    return this.planMaterials
      .createQueryBuilder('pm')
      .leftJoin(MaterialBatch, 'b', 'b.id = pm."materialBatchId"')
      .select([
        'pm.id AS id',
        'pm."planId" AS "planId"',
        'pm."stageId" AS "stageId"',
        'pm."materialBatchId" AS "materialBatchId"',
        'pm.quantity AS quantity',
        'pm.unit AS unit',
        'b.name AS "materialName"',
        'b."batchNo" AS "batchNo"',
        'b."materialType" AS "materialType"',
        'b.supplier AS supplier',
      ])
      .where('pm."planId" IN (:...planIds)', { planIds })
      .getRawMany<{ planId: string } & Record<string, unknown>>();
  }
}
