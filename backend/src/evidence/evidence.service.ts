import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Collection,
  InspectionImage,
  Assessment,
  RestorationPlan,
  ApprovalRequest,
  MaterialBatch,
  OperationLog,
  EnvironmentObservation,
  EvidenceExport,
} from '../entities';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../common/enums';
import { AuthUser } from '../common/current-user.decorator';

@Injectable()
export class EvidenceService {
  constructor(
    @InjectRepository(Collection) private readonly collections: Repository<Collection>,
    @InjectRepository(InspectionImage) private readonly images: Repository<InspectionImage>,
    @InjectRepository(Assessment) private readonly assessments: Repository<Assessment>,
    @InjectRepository(RestorationPlan) private readonly plans: Repository<RestorationPlan>,
    @InjectRepository(ApprovalRequest) private readonly approvals: Repository<ApprovalRequest>,
    @InjectRepository(MaterialBatch) private readonly materials: Repository<MaterialBatch>,
    @InjectRepository(OperationLog) private readonly logs: Repository<OperationLog>,
    @InjectRepository(EnvironmentObservation)
    private readonly observations: Repository<EnvironmentObservation>,
    @InjectRepository(EvidenceExport) private readonly exports: Repository<EvidenceExport>,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  /**
   * 组装某藏品的完整证据链：
   * 藏品档案 → 检查影像 → 状况评估 → 修复计划(含阶段) → 审批(含步骤) →
   * 操作日志(关联材料批次) → 环境观测。
   * 回答"为什么采用这个方案、谁批准、用了什么材料、修复后是否出现新损伤"。
   */
  async buildChain(collectionId: string) {
    const collection = await this.collections.findOne({ where: { id: collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');

    const [imgs, assessments, plans, logs, observations] = await Promise.all([
      this.images.find({ where: { collectionId }, order: { createdAt: 'ASC' } }),
      this.assessments.find({ where: { collectionId }, order: { createdAt: 'DESC' } }),
      this.plans.find({
        where: { collectionId },
        relations: ['phases', 'approvals', 'approvals.steps'],
        order: { createdAt: 'ASC' },
      }),
      this.logs.find({ where: { collectionId }, order: { performedAt: 'ASC' } }),
      this.observations.find({ where: { collectionId }, order: { observedAt: 'ASC' } }),
    ]);

    // 关联材料批次详情
    const batchIds = Array.from(
      new Set(logs.flatMap((l) => l.materialBatchIds || [])),
    );
    const batches = batchIds.length
      ? await this.materials.find({ where: { id: In(batchIds) } })
      : [];
    const batchMap = new Map(batches.map((b) => [b.id, b]));

    // 影像补充可访问 URL
    const images = await Promise.all(
      imgs.map(async (i) => ({
        ...i,
        url: await this.storage.getUrl(i.objectKey),
      })),
    );

    // 排序阶段
    plans.forEach((p) => p.phases?.sort((a, b) => a.sequence - b.sequence));

    const damageImages = images.filter((i) => i.kind === 'damage');

    return {
      collection,
      images,
      assessments,
      plans,
      operationLogs: logs.map((l) => ({
        ...l,
        materials: (l.materialBatchIds || []).map((bid) => batchMap.get(bid)).filter(Boolean),
      })),
      environmentObservations: observations,
      summary: {
        imageCount: images.length,
        assessmentCount: assessments.length,
        planCount: plans.length,
        approvedPlans: plans.filter((p) => p.status === 'approved').length,
        operationCount: logs.length,
        materialsUsed: batches.length,
        observationCount: observations.length,
        outOfRangeObservations: observations.filter((o) => o.outOfRange).length,
        newDamageDetected: damageImages.length > 0,
        newDamageImageCount: damageImages.length,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  /** 生成并持久化一次证据导出快照 */
  async export(collectionId: string, actor: AuthUser) {
    const chain = await this.buildChain(collectionId);
    const title = `证据链导出-${chain.collection.accessionNumber}-${new Date()
      .toISOString()
      .slice(0, 10)}`;

    const json = Buffer.from(JSON.stringify(chain, null, 2), 'utf-8');
    const key = this.storage.buildKey(`evidence/${collectionId}`, `${title}.json`);
    let objectKey: string | undefined;
    try {
      const stored = await this.storage.put(key, json, 'application/json');
      objectKey = stored.objectKey;
    } catch {
      objectKey = undefined;
    }

    const record = this.exports.create({
      collectionId,
      title,
      snapshot: chain,
      objectKey,
      exportedBy: actor?.displayName,
    });
    const saved = await this.exports.save(record);

    await this.audit.record({
      action: AuditAction.EVIDENCE_EXPORT,
      entityType: 'collection',
      entityId: collectionId,
      actor,
      metadata: { exportId: saved.id, title },
    });

    return {
      id: saved.id,
      title,
      objectKey,
      downloadUrl: objectKey ? await this.storage.getUrl(objectKey) : null,
      snapshot: chain,
      createdAt: saved.createdAt,
    };
  }

  async listExports(collectionId?: string) {
    const where = collectionId ? { collectionId } : {};
    const list = await this.exports.find({
      where,
      order: { createdAt: 'DESC' },
    });
    return Promise.all(
      list.map(async (e) => ({
        id: e.id,
        collectionId: e.collectionId,
        title: e.title,
        objectKey: e.objectKey,
        downloadUrl: e.objectKey ? await this.storage.getUrl(e.objectKey) : null,
        summary: (e.snapshot as any)?.summary,
        createdAt: e.createdAt,
        exportedBy: e.exportedBy,
      })),
    );
  }

  async getExport(id: string) {
    const e = await this.exports.findOne({ where: { id } });
    if (!e) throw new NotFoundException('导出记录不存在');
    return {
      ...e,
      downloadUrl: e.objectKey ? await this.storage.getUrl(e.objectKey) : null,
    };
  }
}
