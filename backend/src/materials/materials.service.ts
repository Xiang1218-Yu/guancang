import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { MaterialBatch, OperationLog } from '../entities';
import { CreateMaterialDto, CreateOperationLogDto } from './dto';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../common/enums';
import { AuthUser } from '../common/current-user.decorator';

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(MaterialBatch) private readonly materials: Repository<MaterialBatch>,
    @InjectRepository(OperationLog) private readonly logs: Repository<OperationLog>,
    private readonly audit: AuditService,
  ) {}

  async createMaterial(dto: CreateMaterialDto, actor: AuthUser) {
    const exists = await this.materials.findOne({ where: { batchNumber: dto.batchNumber } });
    if (exists) throw new ConflictException('批次号已存在');
    const m = this.materials.create({ ...dto, registeredBy: actor?.displayName });
    const saved = await this.materials.save(m);
    await this.audit.record({
      action: AuditAction.MATERIAL_REGISTER,
      entityType: 'material',
      entityId: saved.id,
      actor,
      metadata: { batchNumber: saved.batchNumber, name: saved.name },
    });
    return saved;
  }

  async listMaterials() {
    return this.materials.find({ order: { createdAt: 'DESC' } });
  }

  async getMaterial(id: string) {
    const m = await this.materials.findOne({ where: { id } });
    if (!m) throw new NotFoundException('材料批次不存在');
    return m;
  }

  /** 材料追溯：某批次被哪些操作日志使用 */
  async traceMaterial(id: string) {
    const material = await this.getMaterial(id);
    const usages = await this.logs
      .createQueryBuilder('log')
      .where(`log.materialBatchIds @> :arr`, { arr: JSON.stringify([id]) })
      .orderBy('log.performedAt', 'DESC')
      .getMany();
    return { material, usages };
  }

  async createOperationLog(dto: CreateOperationLogDto, actor: AuthUser) {
    // 校验材料批次存在
    if (dto.materialBatchIds?.length) {
      const found = await this.materials.find({
        where: { id: In(dto.materialBatchIds) },
      });
      if (found.length !== dto.materialBatchIds.length) {
        throw new NotFoundException('部分材料批次不存在');
      }
    }
    const log = this.logs.create({
      collectionId: dto.collectionId,
      planId: dto.planId,
      phaseId: dto.phaseId,
      action: dto.action,
      detail: dto.detail,
      performedAt: new Date(dto.performedAt),
      materialBatchIds: dto.materialBatchIds || [],
      materialUsage: dto.materialUsage || [],
      imageIds: dto.imageIds || [],
      performedBy: actor?.displayName,
    });
    const saved = await this.logs.save(log);
    await this.audit.record({
      action: AuditAction.OPERATION_LOG,
      entityType: 'collection',
      entityId: dto.collectionId,
      actor,
      metadata: {
        logId: saved.id,
        action: saved.action,
        materialBatchIds: saved.materialBatchIds,
      },
    });
    return saved;
  }

  async listOperationLogs(collectionId?: string) {
    const where = collectionId ? { collectionId } : {};
    return this.logs.find({ where, order: { performedAt: 'DESC' } });
  }
}
