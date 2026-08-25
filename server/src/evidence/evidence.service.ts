import { BadRequestException, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EvidenceExport } from '../database/entities/evidence-export.entity';
import { Collection } from '../database/entities/collection.entity';
import { InspectionImage } from '../database/entities/inspection-image.entity';
import { ConditionReport } from '../database/entities/condition-report.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { PlanVersion } from '../database/entities/plan-version.entity';
import { MaterialBatch } from '../database/entities/material-batch.entity';
import { OperationLog } from '../database/entities/operation-log.entity';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { ReviewRecord } from '../database/entities/review-record.entity';
import { AuditLog } from '../database/entities/audit-log.entity';
import { User } from '../database/entities/user.entity';
import {
  APPROVAL_STATUS_LABELS,
  ExportStatus,
  GRADE_LABELS,
  PLAN_STATUS_LABELS,
  ROLE_LABELS,
} from '../database/enums';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../common/audit.service';

@Injectable()
export class EvidenceService {
  private readonly logger = new Logger(EvidenceService.name);

  constructor(
    @InjectRepository(EvidenceExport)
    private readonly exportRepo: Repository<EvidenceExport>,
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(InspectionImage)
    private readonly imageRepo: Repository<InspectionImage>,
    @InjectRepository(ConditionReport)
    private readonly reportRepo: Repository<ConditionReport>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(PlanVersion)
    private readonly versionRepo: Repository<PlanVersion>,
    @InjectRepository(MaterialBatch)
    private readonly batchRepo: Repository<MaterialBatch>,
    @InjectRepository(OperationLog)
    private readonly operationRepo: Repository<OperationLog>,
    @InjectRepository(EnvironmentObservation)
    private readonly envRepo: Repository<EnvironmentObservation>,
    @InjectRepository(ReviewRecord)
    private readonly reviewRepo: Repository<ReviewRecord>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepo: Repository<AuditLog>,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async list(collectionId?: string) {
    const where: any = {};
    if (collectionId) where.collectionId = collectionId;
    return this.exportRepo.find({
      where,
      relations: ['collection', 'requestedBy'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const record = await this.exportRepo.findOne({
      where: { id },
      relations: ['collection', 'requestedBy'],
    });
    if (!record) throw new NotFoundException('导出记录不存在');
    return { ...record, fileSize: Number(record.fileSize) };
  }

  async getDownload(id: string, format: 'json' | 'md') {
    const record = await this.exportRepo.findOne({ where: { id }, relations: ['collection'] });
    if (!record) throw new NotFoundException('导出记录不存在');
    const key = format === 'json' ? record.jsonKey : record.markdownKey;
    if (!key) throw new NotFoundException('证据文件不存在');
    const obj = await this.storage.get(key);
    if (!obj) throw new NotFoundException('证据文件已从存储中移除');
    const filename = `证据包_${record.collection.accessionNo}_${record.id.slice(0, 8)}.${format === 'json' ? 'json' : 'md'}`;
    return { body: obj.body, contentType: obj.contentType, filename };
  }

  // 生成证据包：聚合藏品完整证据链，写出 JSON 与 Markdown 到对象存储
  async createExport(collectionId: string, planId: string | null, user: User) {
    const collection = await this.collectionRepo.findOne({ where: { id: collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');
    // 归属校验：限定导出的计划必须属于该藏品
    if (planId) {
      const plan = await this.planRepo.findOne({ where: { id: planId } });
      if (!plan) throw new NotFoundException('修复计划不存在');
      if (plan.collectionId !== collectionId) {
        throw new BadRequestException('指定计划不属于该藏品');
      }
    }

    const record = this.exportRepo.create({
      collectionId,
      planId: planId || null,
      status: ExportStatus.PENDING,
      requestedById: user.id,
    });
    const saved = await this.exportRepo.save(record);

    try {
      const manifest = await this.buildManifest(collection, planId, saved.id, user);
      const json = Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8');
      const markdown = Buffer.from(this.renderMarkdown(manifest), 'utf-8');

      const jsonKey = `evidence/${saved.id}/evidence-${saved.id.slice(0, 8)}.json`;
      const mdKey = `evidence/${saved.id}/evidence-${saved.id.slice(0, 8)}.md`;
      await this.storage.put(jsonKey, json, 'application/json; charset=utf-8');
      await this.storage.put(mdKey, markdown, 'text/markdown; charset=utf-8');

      saved.status = ExportStatus.DONE;
      saved.jsonKey = jsonKey;
      saved.markdownKey = mdKey;
      saved.fileSize = json.length + markdown.length;
      await this.exportRepo.save(saved);

      await this.audit.record({
        entityType: 'EXPORT',
        entityId: saved.id,
        action: 'EVIDENCE_EXPORT',
        summary: `导出藏品《${collection.name}》证据包（JSON + Markdown）`,
        detail: { collectionId, planId: planId || null, sections: Object.keys(manifest).length },
        actor: user,
      });

      return this.findOne(saved.id);
    } catch (err) {
      saved.status = ExportStatus.FAILED;
      saved.errorMessage = (err as Error).message;
      await this.exportRepo.save(saved);
      this.logger.error(`证据导出失败: ${(err as Error).message}`);
      // 以 422 返回明确原因（如源影像缺失），前端可直接提示
      throw new UnprocessableEntityException((err as Error).message);
    }
  }

  private async buildManifest(collection: Collection, planId: string | null, exportId: string, user: User) {
    const [images, reports, plans, batches, operations, environments, reviews, audits] = await Promise.all([
      this.imageRepo.find({
        where: { collectionId: collection.id },
        relations: ['uploadedBy'],
        order: { createdAt: 'ASC' },
      }),
      this.reportRepo.find({
        where: { collectionId: collection.id },
        relations: ['assessor'],
        order: { assessedDate: 'ASC' },
      }),
      this.planRepo.find({
        where: planId ? { id: planId } : { collectionId: collection.id },
        relations: ['createdBy', 'phases', 'approvals', 'approvals.initiatedBy', 'approvals.planVersion', 'approvals.planVersion.submittedBy', 'approvals.steps', 'approvals.steps.decidedBy'],
        order: { createdAt: 'ASC' },
      }),
      this.batchRepo.find({
        where: { collectionId: collection.id },
        relations: ['registeredBy'],
        order: { createdAt: 'ASC' },
      }),
      this.operationRepo.find({
        where: { collectionId: collection.id },
        relations: ['operator', 'phase'],
        order: { operatedAt: 'ASC' },
      }),
      this.envRepo.find({
        where: { collectionId: collection.id },
        relations: ['observer'],
        order: { observedAt: 'ASC' },
      }),
      this.reviewRepo.find({
        where: { collectionId: collection.id },
        relations: ['reviewer', 'plan', 'planVersion'],
        order: { reviewDate: 'ASC' },
      }),
      this.auditLogRepo.find({
        where: [{ entityType: 'COLLECTION', entityId: collection.id } as any],
        relations: ['actor'],
        order: { createdAt: 'ASC' },
        take: 500,
      }),
    ]);

    // 收集与藏品相关的全部审计（按实体类型分别查询，避免漏掉计划/审批/材料等记录）
    const relatedAudits: AuditLog[] = [];
    const auditTypes = ['PLAN', 'APPROVAL', 'MATERIAL', 'OPERATION', 'ENVIRONMENT', 'REVIEW', 'CONDITION_REPORT', 'EXPORT'];
    for (const type of auditTypes) {
      const rows = await this.auditLogRepo.find({
        where: { entityType: type },
        relations: ['actor'],
        order: { createdAt: 'ASC' },
        take: 1000,
      });
      const typePlanIds = new Set(plans.map((p) => p.id));
      relatedAudits.push(
        ...rows.filter((r) => {
          if (type === 'EXPORT') return r.entityId === exportId || this.auditBelongsToCollection(r, collection.id);
          if (type === 'PLAN') return typePlanIds.has(r.entityId);
          if (type === 'APPROVAL') return plans.some((p) => p.approvals?.some((a) => a.id === r.entityId));
          if (type === 'MATERIAL') return batches.some((b) => b.id === r.entityId);
          if (type === 'OPERATION') return operations.some((o) => o.id === r.entityId);
          if (type === 'ENVIRONMENT') return environments.some((e) => e.id === r.entityId);
          if (type === 'REVIEW') return reviews.some((r2) => r2.id === r.entityId);
          if (type === 'CONDITION_REPORT') return reports.some((rp) => rp.id === r.entityId);
          return false;
        }),
      );
    }
    audits.push(...relatedAudits.filter((r) => !audits.some((a) => a.id === r.id)));
    audits.sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));

    // 影像固化策略：
    //  - 源影像在对象存储中缺失 → 直接判定导出失败（数据完整性，不产生残缺证据包）
    //  - 固化副本写入失败（存储故障）→ 回退源对象长期稳定地址，并标记 archived=false
    const imagesWithUrls: any[] = [];
    for (const img of images) {
      const safeName = img.filename.replace(/[^\w一-龥.\-]+/g, '_');
      const bundleKey = `evidence/${exportId}/images/${img.id}-${safeName}`;
      const sourceStableUrl = await this.storage.getStableUrl(img.storageKey);

      const src = await this.storage.get(img.storageKey);
      if (!src) {
        throw new Error(`检查影像「${img.filename}」在对象存储中已缺失（${img.storageKey}），证据包导出中止，请先补齐影像`);
      }

      let archived = false;
      let finalBundleUrl = sourceStableUrl;
      try {
        await this.storage.copyObject(img.storageKey, bundleKey);
        archived = true;
        finalBundleUrl = await this.storage.getStableUrl(bundleKey);
      } catch (e) {
        this.logger.warn(`影像固化副本写入失败，回退源对象稳定地址：${img.storageKey} - ${(e as Error).message}`);
      }

      imagesWithUrls.push({
        id: img.id,
        filename: img.filename,
        kind: img.kind,
        caption: img.caption,
        mimeType: img.mimeType,
        size: Number(img.size),
        uploadedBy: img.uploadedBy?.name,
        uploadedAt: img.createdAt,
        storageKey: img.storageKey,
        bundleKey: archived ? bundleKey : null,
        archived,
        url: await this.storage.getUrl(img.storageKey),
        bundleUrl: finalBundleUrl,
      });
    }
    const imageArchival = {
      total: imagesWithUrls.length,
      archived: imagesWithUrls.filter((i: any) => i.archived).length,
      fallback: imagesWithUrls.filter((i: any) => !i.archived).length,
    };

    return {
      exportId,
      exportedAt: new Date().toISOString(),
      exportedBy: { id: user.id, name: user.name, role: user.role, roleLabel: ROLE_LABELS[user.role] },
      scope: { collectionId: collection.id, planId: planId || null },
      storageDriver: this.storage.driverName,
      imageArchival,
      collection: {
        id: collection.id,
        accessionNo: collection.accessionNo,
        name: collection.name,
        category: collection.category,
        period: collection.period,
        dimensions: collection.dimensions,
        location: collection.location,
        description: collection.description,
        conditionSummary: collection.conditionSummary,
      },
      conditionReports: reports.map((r) => ({
        id: r.id,
        assessedDate: r.assessedDate,
        grade: r.grade,
        gradeLabel: GRADE_LABELS[r.grade] || r.grade,
        conditionDetail: r.conditionDetail,
        recommendation: r.recommendation,
        assessor: r.assessor?.name,
      })),
      images: imagesWithUrls,
      // 计划按「不可变提交版本」呈现：每轮审批引用的阶段方案以提交时固化的快照为准
      plans: plans.map((p) => {
        const versions = [...(p.approvals || [])]
          .filter((a) => a.planVersion)
          .sort((a, b) => a.round - b.round)
          .map((a) => ({
            versionId: a.planVersion.id,
            version: a.planVersion.version,
            title: a.planVersion.title,
            summary: a.planVersion.summary,
            submittedAt: a.planVersion.submittedAt,
            submittedBy: a.planVersion.submittedBy?.name || a.initiatedBy?.name,
            phases: [...(a.planVersion.phasesSnapshot || [])]
              .sort((x, y) => x.sequence - y.sequence)
              .map((ph: any) => ({
                sequence: ph.sequence,
                name: ph.name,
                objective: ph.objective,
                steps: ph.steps,
                plannedMaterials: ph.plannedMaterials,
                plannedStartDate: ph.plannedStartDate,
                plannedEndDate: ph.plannedEndDate,
              })),
            approval: {
              id: a.id,
              round: a.round,
              status: a.status,
              statusLabel: APPROVAL_STATUS_LABELS[a.status],
              submitNote: a.submitNote,
              createdAt: a.createdAt,
              completedAt: a.completedAt,
              steps: [...(a.steps || [])]
                .sort((x, y) => x.sequence - y.sequence)
                .map((s) => ({
                  sequence: s.sequence,
                  role: s.role,
                  roleLabel: ROLE_LABELS[s.role],
                  status: s.status,
                  decidedBy: s.decidedBy?.name || null,
                  comment: s.comment,
                  decidedAt: s.decidedAt,
                })),
            },
          }));
        return {
          id: p.id,
          title: p.title,
          currentVersion: p.version,
          status: p.status,
          statusLabel: PLAN_STATUS_LABELS[p.status],
          summary: p.summary,
          createdBy: p.createdBy?.name,
          createdAt: p.createdAt,
          submittedAt: p.submittedAt,
          decidedAt: p.decidedAt,
          // 草稿态（从未提交）展示当前工作区阶段
          draftPhases: versions.length
            ? []
            : [...(p.phases || [])]
                .sort((a, b) => a.sequence - b.sequence)
                .map((ph) => ({
                  sequence: ph.sequence,
                  name: ph.name,
                  objective: ph.objective,
                  steps: ph.steps,
                  plannedMaterials: ph.plannedMaterials,
                  plannedStartDate: ph.plannedStartDate,
                  plannedEndDate: ph.plannedEndDate,
                })),
          versions,
        };
      }),
      materialBatches: batches.map((b) => ({
        id: b.id,
        name: b.name,
        batchNo: b.batchNo,
        manufacturer: b.manufacturer,
        specification: b.specification,
        quantity: Number(b.quantity),
        unit: b.unit,
        receivedDate: b.receivedDate,
        usedDate: b.usedDate,
        safetyNote: b.safetyNote,
        notes: b.notes,
        registeredBy: b.registeredBy?.name,
        createdAt: b.createdAt,
      })),
      operationLogs: operations.map((o) => ({
        id: o.id,
        title: o.title,
        description: o.description,
        phase: o.phase?.name || null,
        materialBatchIds: o.materialBatchIds || [],
        materials: (o.materialBatchIds || [])
          .map((mid) => batches.find((b) => b.id === mid))
          .filter(Boolean)
          .map((b) => `${b.name}（批号 ${b.batchNo}）`),
        operator: o.operator?.name,
        operatedAt: o.operatedAt,
      })),
      environmentObservations: environments.map((e) => ({
        id: e.id,
        observedAt: e.observedAt,
        temperature: Number(e.temperature),
        humidity: Number(e.humidity),
        lightLevel: e.lightLevel != null ? Number(e.lightLevel) : null,
        notes: e.notes,
        observer: e.observer?.name,
      })),
      reviews: reviews.map((r) => ({
        id: r.id,
        reviewDate: r.reviewDate,
        planTitle: r.plan?.title,
        planVersion: r.planVersion?.version || null,
        newDamageFound: r.newDamageFound,
        damageDescription: r.damageDescription,
        conclusion: r.conclusion,
        linkedEnvironmentIds: r.linkedEnvironmentIds || [],
        linkedApprovalIds: r.linkedApprovalIds || [],
        reviewer: r.reviewer?.name,
      })),
      auditTrail: audits.map((a) => ({
        id: a.id,
        time: a.createdAt,
        actor: a.actor?.name,
        actorRole: a.actorRole ? ROLE_LABELS[a.actorRole] : null,
        action: a.action,
        summary: a.summary,
        entityType: a.entityType,
        entityId: a.entityId,
      })),
    };
  }

  private auditBelongsToCollection(audit: AuditLog, _collectionId: string): boolean {
    return audit.entityType === 'EXPORT' && audit.detail?.collectionId === _collectionId;
  }

  private renderMarkdown(m: any): string {
    const lines: string[] = [];
    lines.push(`# 馆藏修复证据包`);
    lines.push('');
    lines.push(`- 藏品：**${m.collection.name}**（馆藏编号 ${m.collection.accessionNo}）`);
    lines.push(`- 类别 / 年代：${m.collection.category} / ${m.collection.period || '—'}`);
    lines.push(`- 导出时间：${new Date(m.exportedAt).toLocaleString('zh-CN')}`);
    lines.push(`- 导出人：${m.exportedBy.name}（${m.exportedBy.roleLabel}）`);
    lines.push(`- 存储驱动：${m.storageDriver}`);
    lines.push('');

    lines.push(`## 一、藏品档案`);
    lines.push('');
    lines.push(`| 项目 | 内容 |`);
    lines.push(`| --- | --- |`);
    lines.push(`| 尺寸 | ${m.collection.dimensions || '—'} |`);
    lines.push(`| 存放位置 | ${m.collection.location || '—'} |`);
    lines.push(`| 当前状况 | ${m.collection.conditionSummary || '—'} |`);
    lines.push('');
    if (m.collection.description) lines.push(`> ${m.collection.description}`);
    lines.push('');

    lines.push(`## 二、状况评估（${m.conditionReports.length} 条）`);
    for (const r of m.conditionReports) {
      lines.push('');
      lines.push(`### ${r.assessedDate} · ${r.gradeLabel}（评估人：${r.assessor || '—'}）`);
      lines.push(`- 现状病害：${r.conditionDetail}`);
      if (r.recommendation) lines.push(`- 修复建议：${r.recommendation}`);
    }
    lines.push('');

    lines.push(`## 三、检查影像（${m.images.length} 张）`);
    lines.push(`影像归档：${m.imageArchival?.archived ?? 0} 张已随证据包固化（evidence/ 目录长效地址），${m.imageArchival?.fallback ?? 0} 张回退源对象稳定地址。`);
    for (const img of m.images) {
      lines.push(`- [${img.filename}](${img.bundleUrl || img.url}) — ${img.kind}｜${img.caption || '无说明'}｜上传：${img.uploadedBy || '—'}`);
    }
    lines.push('');

    lines.push(`## 四、修复计划版本与审批（${m.plans.length} 个计划）`);
    for (const p of m.plans) {
      lines.push('');
      lines.push(`### 《${p.title}》— 当前状态：${p.statusLabel}（v${p.currentVersion}）`);
      lines.push(`- 编制人：${p.createdBy || '—'}`);
      if (p.versions.length === 0) {
        lines.push(`- （尚未提交审批，草稿阶段）`);
        for (const ph of p.draftPhases || []) {
          lines.push(`  ${ph.sequence}. **${ph.name}**（${ph.plannedStartDate || '?'} ~ ${ph.plannedEndDate || '?'}）`);
        }
      }
      for (const v of p.versions) {
        const a = v.approval;
        lines.push('');
        lines.push(`#### v${v.version}（提交固化版本）— 审批：${a.statusLabel}`);
        lines.push(`- 提交人：${v.submittedBy || '—'}；提交时间：${v.submittedAt ? new Date(v.submittedAt).toLocaleString('zh-CN') : '—'}`);
        if (v.summary) lines.push(`- 方案概述：${v.summary}`);
        if (a.submitNote) lines.push(`- 提交说明：${a.submitNote}`);
        lines.push(`- 该版本修复阶段（不可变快照）：`);
        for (const ph of v.phases) {
          lines.push(`  ${ph.sequence}. **${ph.name}**（${ph.plannedStartDate || '?'} ~ ${ph.plannedEndDate || '?'}）`);
          if (ph.objective) lines.push(`     - 目标：${ph.objective}`);
          if (ph.steps) lines.push(`     - 步骤：${ph.steps.replace(/\n/g, '；')}`);
          if (ph.plannedMaterials) lines.push(`     - 拟用材料：${ph.plannedMaterials.replace(/\n/g, '；')}`);
        }
        lines.push(`- 第 ${a.round} 轮审批结论（发起人：${a.initiatedBy || '—'}）：`);
        for (const s of a.steps) {
          const result = s.status === 'PENDING' ? '待处理' : s.status === 'APPROVED' ? '通过' : '退回';
          lines.push(
            `  - 节点 ${s.sequence}（${s.roleLabel}）：${result}${s.decidedBy ? `，${s.decidedBy}` : ''}${s.comment ? `，意见：${s.comment}` : ''}`,
          );
        }
      }
    }
    lines.push('');

    lines.push(`## 五、材料批次与使用追溯（${m.materialBatches.length} 批）`);
    lines.push('');
    lines.push(`| 材料 | 批号 | 厂商 | 数量 | 登记人 |`);
    lines.push(`| --- | --- | --- | --- | --- |`);
    for (const b of m.materialBatches) {
      lines.push(`| ${b.name} | ${b.batchNo} | ${b.manufacturer || '—'} | ${b.quantity}${b.unit} | ${b.registeredBy || '—'} |`);
    }
    lines.push('');

    lines.push(`## 六、修复操作日志（${m.operationLogs.length} 条）`);
    for (const o of m.operationLogs) {
      const mats = o.materials.length ? `；用材料：${o.materials.join('、')}` : '';
      lines.push(`- ${new Date(o.operatedAt).toLocaleString('zh-CN')} ${o.title}（${o.operator || '—'}${o.phase ? `，阶段：${o.phase}` : ''}）${mats}`);
      lines.push(`  ${o.description}`);
    }
    lines.push('');

    lines.push(`## 七、环境观测（${m.environmentObservations.length} 条）`);
    lines.push('');
    lines.push(`| 时间 | 温度(℃) | 湿度(%RH) | 光照(lux) | 观测人 | 备注 |`);
    lines.push(`| --- | --- | --- | --- | --- | --- |`);
    for (const e of m.environmentObservations) {
      lines.push(`| ${new Date(e.observedAt).toLocaleString('zh-CN')} | ${e.temperature} | ${e.humidity} | ${e.lightLevel ?? '—'} | ${e.observer || '—'} | ${e.notes || ''} |`);
    }
    lines.push('');

    lines.push(`## 八、复查记录（${m.reviews.length} 条）`);
    for (const r of m.reviews) {
      lines.push('');
      lines.push(`### ${r.reviewDate} 复查《${r.planTitle || '—'}》${r.planVersion ? ` v${r.planVersion}` : ''} — ${r.newDamageFound ? '⚠️ 发现新损伤' : '未发现新损伤'}`);
      if (r.newDamageFound && r.damageDescription) lines.push(`- 新损伤描述：${r.damageDescription}`);
      lines.push(`- 复查结论：${r.conclusion}`);
      lines.push(`- 关联证据：环境观测 ${r.linkedEnvironmentIds?.length || 0} 条、审批记录 ${r.linkedApprovalIds?.length || 0} 轮；复查人：${r.reviewer || '—'}`);
    }
    lines.push('');

    lines.push(`## 九、审计轨迹（${m.auditTrail.length} 条）`);
    lines.push('');
    lines.push(`| 时间 | 操作人 | 角色 | 动作 | 说明 |`);
    lines.push(`| --- | --- | --- | --- | --- |`);
    for (const a of m.auditTrail) {
      lines.push(`| ${new Date(a.time).toLocaleString('zh-CN')} | ${a.actor || '—'} | ${a.actorRole || '—'} | ${a.action} | ${(a.summary || '').replace(/\|/g, '/')} |`);
    }
    lines.push('');
    return lines.join('\n');
  }
}
