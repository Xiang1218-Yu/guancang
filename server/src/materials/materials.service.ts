import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { MaterialBatch } from '../database/entities/material-batch.entity';
import { OperationLog } from '../database/entities/operation-log.entity';
import { Collection } from '../database/entities/collection.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { PlanPhase } from '../database/entities/plan-phase.entity';
import { User } from '../database/entities/user.entity';
import { AuditService } from '../common/audit.service';
import { CreateMaterialBatchDto, CreateOperationLogDto } from './dto/materials.dto';

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(MaterialBatch)
    private readonly batchRepo: Repository<MaterialBatch>,
    @InjectRepository(OperationLog)
    private readonly operationRepo: Repository<OperationLog>,
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(PlanPhase)
    private readonly phaseRepo: Repository<PlanPhase>,
    private readonly audit: AuditService,
  ) {}

  async createBatch(dto: CreateMaterialBatchDto, user: User) {
    const collection = await this.collectionRepo.findOne({ where: { id: dto.collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');
    // 归属校验：关联计划必须属于同一藏品
    if (dto.planId) {
      const plan = await this.planRepo.findOne({ where: { id: dto.planId } });
      if (!plan) throw new NotFoundException('关联的修复计划不存在');
      if (plan.collectionId !== dto.collectionId) {
        throw new BadRequestException('关联的修复计划不属于该藏品');
      }
    }
    const batch = this.batchRepo.create({
      ...dto,
      quantity: dto.quantity || 0,
      unit: dto.unit || '件',
      registeredById: user.id,
    });
    const saved = await this.batchRepo.save(batch);
    await this.audit.record({
      entityType: 'MATERIAL',
      entityId: saved.id,
      action: 'MATERIAL_REGISTER',
      summary: `登记材料批次：${saved.name}（批号 ${saved.batchNo}）`,
      detail: { name: saved.name, batchNo: saved.batchNo, collectionId: saved.collectionId },
      actor: user,
    });
    return this.batchRepo.findOne({
      where: { id: saved.id },
      relations: ['collection', 'registeredBy'],
    });
  }

  async findBatches(filter: { collectionId?: string; query?: string }) {
    const qb = this.batchRepo
      .createQueryBuilder('batch')
      .leftJoinAndSelect('batch.collection', 'collection')
      .leftJoinAndSelect('batch.registeredBy', 'registeredBy')
      .orderBy('batch.createdAt', 'DESC');
    if (filter.collectionId) {
      qb.andWhere('batch.collectionId = :collectionId', { collectionId: filter.collectionId });
    }
    if (filter.query) {
      qb.andWhere('(batch.name ILIKE :q OR batch.batchNo ILIKE :q OR batch.manufacturer ILIKE :q)', {
        q: `%${filter.query}%`,
      });
    }
    const batches = await qb.getMany();
    // 附带每个批次被哪些操作日志引用（材料追溯）
    const operations = await this.operationRepo.find({
      relations: ['operator', 'phase'],
      order: { operatedAt: 'DESC' },
    });
    return batches.map((batch) => ({
      ...batch,
      quantity: Number(batch.quantity),
      usages: operations
        .filter((op) => (op.materialBatchIds || []).includes(batch.id))
        .map((op) => ({
          id: op.id,
          title: op.title,
          operatedAt: op.operatedAt,
          operatorName: op.operator?.name,
          phaseName: op.phase?.name,
        })),
    }));
  }

  async findBatch(id: string) {
    const batch = await this.batchRepo.findOne({
      where: { id },
      relations: ['collection', 'registeredBy'],
    });
    if (!batch) throw new NotFoundException('材料批次不存在');
    const usages = await this.operationRepo
      .createQueryBuilder('op')
      .leftJoinAndSelect('op.operator', 'operator')
      .leftJoinAndSelect('op.phase', 'phase')
      .where(':id = ANY(op."materialBatchIds")', { id })
      .orderBy('op.operatedAt', 'DESC')
      .getMany();
    return { ...batch, quantity: Number(batch.quantity), usages };
  }

  async createOperation(dto: CreateOperationLogDto, user: User) {
    const collection = await this.collectionRepo.findOne({ where: { id: dto.collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');

    // 归属校验：计划必须属于该藏品
    let validatedPlan: RestorationPlan | null = null;
    if (dto.planId) {
      validatedPlan = await this.planRepo.findOne({ where: { id: dto.planId } });
      if (!validatedPlan) throw new NotFoundException('关联的修复计划不存在');
      if (validatedPlan.collectionId !== dto.collectionId) {
        throw new BadRequestException('关联的修复计划不属于该藏品');
      }
    }

    // 归属校验：阶段必须属于该计划
    if (dto.phaseId) {
      if (!dto.planId) throw new BadRequestException('关联阶段时必须同时关联所属计划');
      const phase = await this.phaseRepo.findOne({ where: { id: dto.phaseId } });
      if (!phase) throw new NotFoundException('关联的计划阶段不存在');
      if (phase.planId !== dto.planId) {
        throw new BadRequestException('该阶段不属于所选计划');
      }
    }

    // 归属校验：所用材料批次必须属于该藏品（若批次绑定了计划，还须与所选计划一致）
    const materialBatchIds = dto.materialBatchIds || [];
    if (materialBatchIds.length) {
      const batches = await this.batchRepo.find({ where: { id: In(materialBatchIds) } });
      if (batches.length !== materialBatchIds.length) {
        throw new NotFoundException('存在无法识别的材料批次');
      }
      for (const batch of batches) {
        if (batch.collectionId !== dto.collectionId) {
          throw new BadRequestException(`材料批次 ${batch.name}（${batch.batchNo}）不属于该藏品，不能引用`);
        }
        if (validatedPlan && batch.planId && batch.planId !== validatedPlan.id) {
          throw new BadRequestException(`材料批次 ${batch.name}（${batch.batchNo}）属于其他修复计划`);
        }
      }
    }

    const log = this.operationRepo.create({
      collectionId: dto.collectionId,
      planId: dto.planId || null,
      phaseId: dto.phaseId || null,
      title: dto.title,
      description: dto.description,
      materialBatchIds,
      operatedAt: new Date(dto.operatedAt),
      operatorId: user.id,
    });
    const saved = await this.operationRepo.save(log);
    await this.audit.record({
      entityType: 'OPERATION',
      entityId: saved.id,
      action: 'OPERATION_LOG',
      summary: `登记修复操作：${saved.title}`,
      detail: { collectionId: dto.collectionId, planId: dto.planId, materials: dto.materialBatchIds?.length || 0 },
      actor: user,
    });
    return this.operationRepo.findOne({
      where: { id: saved.id },
      relations: ['operator', 'phase', 'plan'],
    });
  }

  async findOperations(filter: { collectionId?: string; planId?: string }) {
    const where: any = {};
    if (filter.collectionId) where.collectionId = filter.collectionId;
    if (filter.planId) where.planId = filter.planId;
    const logs = await this.operationRepo.find({
      where,
      relations: ['operator', 'phase', 'plan'],
      order: { operatedAt: 'DESC' },
    });
    const batches = await this.batchRepo.find();
    const batchMap = new Map(batches.map((b) => [b.id, b]));
    return logs.map((op) => ({
      ...op,
      materials: (op.materialBatchIds || [])
        .map((id) => batchMap.get(id))
        .filter(Boolean)
        .map((b) => ({ id: b.id, name: b.name, batchNo: b.batchNo })),
    }));
  }
}
