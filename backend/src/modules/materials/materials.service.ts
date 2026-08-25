import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Material,
  MaterialUsage,
  RestorationPlan,
  RestorationStep,
} from '../../entities';

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(Material)
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(MaterialUsage)
    private readonly usageRepo: Repository<MaterialUsage>,
    @InjectRepository(RestorationPlan)
    private readonly planRepo: Repository<RestorationPlan>,
    @InjectRepository(RestorationStep)
    private readonly stepRepo: Repository<RestorationStep>,
  ) {}

  async list(query: any) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;

    const qb = this.materialRepo.createQueryBuilder('material');

    if (query.keyword) {
      qb.andWhere(
        '(material.name ILIKE :keyword OR material.category ILIKE :keyword OR material.manufacturer ILIKE :keyword)',
        { keyword: `%${query.keyword}%` },
      );
    }

    if (query.category) {
      qb.andWhere('material.category = :category', {
        category: query.category,
      });
    }

    qb.orderBy('material.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async detail(id: string) {
    const material = await this.materialRepo.findOne({
      where: { id },
      relations: ['usages', 'usages.plan', 'usages.step'],
      order: { usages: { usedAt: 'DESC' } },
    });

    if (!material) {
      throw new NotFoundException('材料不存在');
    }

    return material;
  }

  async create(dto: any, _userId: string) {
    const material = this.materialRepo.create({
      name: dto.name,
      category: dto.category,
      manufacturer: dto.manufacturer,
      supplier: dto.supplier,
      batchNumber: dto.batchNumber,
      lotNumber: dto.lotNumber,
      productionDate: dto.productionDate
        ? new Date(dto.productionDate)
        : undefined,
      expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined,
      safetyDataSheetUrl: dto.safetyDataSheetUrl,
      composition: dto.composition,
      notes: dto.notes,
      currentStock: dto.currentStock ?? 0,
      unit: dto.unit,
      storageLocation: dto.storageLocation,
    });

    return this.materialRepo.save(material);
  }

  async update(id: string, dto: any) {
    const material = await this.findOrFail(id);

    const stringFields = [
      'name',
      'category',
      'manufacturer',
      'supplier',
      'batchNumber',
      'lotNumber',
      'safetyDataSheetUrl',
      'composition',
      'notes',
      'unit',
      'storageLocation',
    ];

    for (const field of stringFields) {
      if (dto[field] !== undefined) {
        (material as any)[field] = dto[field];
      }
    }

    if (dto.productionDate !== undefined) {
      material.productionDate = dto.productionDate
        ? new Date(dto.productionDate)
        : undefined;
    }

    if (dto.expiryDate !== undefined) {
      material.expiryDate = dto.expiryDate ? new Date(dto.expiryDate) : undefined;
    }

    if (dto.currentStock !== undefined) {
      material.currentStock = dto.currentStock;
    }

    return this.materialRepo.save(material);
  }

  async remove(id: string) {
    const material = await this.findOrFail(id);

    const usageCount = await this.usageRepo.count({
      where: { materialId: id },
    });

    if (usageCount > 0) {
      throw new BadRequestException('该材料存在使用记录，无法删除');
    }

    await this.materialRepo.remove(material);

    return { success: true };
  }

  async createUsage(materialId: string, dto: any, _userId: string) {
    const material = await this.findOrFail(materialId);

    const plan = await this.planRepo.findOne({
      where: { id: dto.planId },
    });
    if (!plan) {
      throw new NotFoundException('修复计划不存在');
    }

    if (dto.stepId) {
      const step = await this.stepRepo.findOne({
        where: { id: dto.stepId, planId: dto.planId },
      });
      if (!step) {
        throw new NotFoundException('修复步骤不存在');
      }
    }

    const quantity = Number(dto.quantity);

    if (material.currentStock < quantity) {
      throw new BadRequestException('库存不足，无法登记使用');
    }

    material.currentStock = material.currentStock - quantity;
    await this.materialRepo.save(material);

    const usage = this.usageRepo.create({
      materialId,
      planId: dto.planId,
      stepId: dto.stepId || undefined,
      quantity,
      unit: dto.unit,
      purpose: dto.purpose,
    });

    const saved = await this.usageRepo.save(usage);

    return this.usageRepo.findOne({
      where: { id: saved.id },
      relations: ['material', 'plan', 'step'],
    });
  }

  async listUsages(materialId: string) {
    await this.findOrFail(materialId);

    return this.usageRepo.find({
      where: { materialId },
      relations: ['plan', 'step'],
      order: { usedAt: 'DESC' },
    });
  }

  async traceByBatch(batchNumber: string) {
    const materials = await this.materialRepo.find({
      where: { batchNumber },
      relations: [
        'usages',
        'usages.plan',
        'usages.plan.collection',
        'usages.step',
      ],
      order: { usages: { usedAt: 'DESC' } },
    });

    return materials;
  }

  async usagesByPlan(planId: string) {
    const plan = await this.planRepo.findOne({
      where: { id: planId },
    });
    if (!plan) {
      throw new NotFoundException('修复计划不存在');
    }

    return this.usageRepo.find({
      where: { planId },
      relations: ['material', 'step'],
      order: { usedAt: 'DESC' },
    });
  }

  private async findOrFail(id: string): Promise<Material> {
    const material = await this.materialRepo.findOne({ where: { id } });
    if (!material) {
      throw new NotFoundException('材料不存在');
    }
    return material;
  }
}
