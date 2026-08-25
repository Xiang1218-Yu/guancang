import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { Artifact } from '../../entities/artifact.entity';
import { CreateMaterialBatchDto } from './dto/material-batch.dto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(MaterialBatch)
    private readonly batches: Repository<MaterialBatch>,
    @InjectRepository(PlanMaterial)
    private readonly planMaterials: Repository<PlanMaterial>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  /** 批次列表，支持名称/批次号关键字与类型过滤 */
  list(filters: { keyword?: string; type?: string }): Promise<MaterialBatch[]> {
    const qb = this.batches.createQueryBuilder('b').orderBy('b."createdAt"', 'DESC');
    if (filters.keyword) {
      qb.andWhere('(b.name ILIKE :kw OR b."batchNo" ILIKE :kw)', { kw: `%${filters.keyword}%` });
    }
    if (filters.type) {
      qb.andWhere('b."materialType" = :type', { type: filters.type });
    }
    return qb.getMany();
  }

  /** 登记材料批次：落库 + 审计，同一事务 */
  async create(user: AuthUser, dto: CreateMaterialBatchDto): Promise<MaterialBatch> {
    const exists = await this.batches.findOne({ where: { batchNo: dto.batchNo } });
    if (exists) throw new BadRequestException('批次号已存在');
    return this.dataSource.transaction(async (manager) => {
      const batch = await manager.save(
        manager.create(MaterialBatch, {
          ...dto,
          registeredById: user.sub,
          registeredByName: user.displayName,
        }),
      );
      await this.audit.record(manager, {
        entityType: 'MaterialBatch',
        entityId: batch.id,
        action: 'MATERIAL_BATCH_CREATE',
        actor: user,
        detail: { name: batch.name, batchNo: batch.batchNo, materialType: batch.materialType },
      });
      return batch;
    });
  }

  /** 批次详情 + 使用去向（联计划/藏品/阶段） */
  async detail(id: string) {
    const batch = await this.batches.findOne({ where: { id } });
    if (!batch) throw new NotFoundException('材料批次不存在');
    const usages = await this.planMaterials
      .createQueryBuilder('pm')
      .innerJoin(RestorationPlan, 'p', 'p.id = pm."planId"')
      .innerJoin(Artifact, 'a', 'a.id = p."artifactId"')
      .leftJoin(PlanStage, 's', 's.id = pm."stageId"')
      .select([
        'pm.id AS id',
        'p.id AS "planId"',
        'p.title AS "planTitle"',
        'a.name AS "artifactName"',
        's.name AS "stageName"',
        'pm.quantity AS quantity',
        'pm.unit AS unit',
        'pm."createdAt" AS "createdAt"',
      ])
      .where('pm."materialBatchId" = :id', { id })
      .orderBy('pm."createdAt"', 'DESC')
      .getRawMany();
    return { ...batch, usages };
  }
}
