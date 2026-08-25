import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  User, UserRole, Collection, CollectionStatus,
  Material, RestorationPlan, PlanStatus, RestorationStep,
  EnvironmentObservation, ConditionAssessment, DamageSeverity,
} from './entities';
import { AuthService } from './modules/auth/auth.service';

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Collection) private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(Material) private readonly materialRepo: Repository<Material>,
    private readonly authService: AuthService,
  ) {}

  async seed() {
    try {
      await this.authService.ensureSeedUsers();
      const collectionCount = await this.collectionRepo.count();
      if (collectionCount === 0) {
        await this.seedDemoData();
      }
    } catch (err) {
      this.logger.error('Seed failed: ' + err.message);
    }
  }

  private async seedDemoData() {
    const restorer = await this.userRepo.findOne({ where: { username: 'restorer' } });
    const manager = await this.userRepo.findOne({ where: { username: 'manager' } });
    if (!restorer || !manager) return;

    const collections = [
      {
        accessionNumber: 'GU-2024-001',
        title: '青花瓷缠枝莲纹瓶',
        description: '明代永乐年间景德镇官窑青花瓷器，瓶身绘缠枝莲纹，釉色莹润。',
        dynasty: '明永乐',
        category: '瓷器',
        material: '瓷胎、青花釉料',
        dimensions: '高32.5cm，口径6.8cm，底径10.2cm',
        status: CollectionStatus.UNDER_RESTORATION,
        location: '修复室A-03',
        managerId: manager.id,
      },
      {
        accessionNumber: 'GU-2024-002',
        title: '山水人物图轴',
        description: '清代绢本设色山水画，描绘文人雅集场景，题跋清晰。',
        dynasty: '清乾隆',
        category: '书画',
        material: '绢本、设色',
        dimensions: '纵128cm，横62cm',
        status: CollectionStatus.ACTIVE,
        location: '库房B-12',
        managerId: manager.id,
      },
      {
        accessionNumber: 'GU-2024-003',
        title: '青铜饕餮纹鼎',
        description: '商代晚期青铜礼器，腹部饰饕餮纹，三足两耳，铭文二字。',
        dynasty: '商代晚期',
        category: '青铜器',
        material: '青铜',
        dimensions: '高28.6cm，口径22.1cm',
        status: CollectionStatus.COMPLETED,
        location: '展厅C-01',
        managerId: manager.id,
      },
    ];

    const savedCollections: Collection[] = [];
    for (const c of collections) {
      const col = this.collectionRepo.create(c);
      savedCollections.push(await this.collectionRepo.save(col));
    }

    const materials = [
      {
        name: '环氧树脂粘合剂',
        category: '粘合剂',
        manufacturer: 'HXTAL',
        supplier: '文保科技有限公司',
        batchNumber: 'HXT-2024-0315',
        lotNumber: 'LOT-A8832',
        productionDate: new Date('2024-03-15'),
        expiryDate: new Date('2026-03-15'),
        currentStock: 45,
        unit: '克',
        storageLocation: '化学品柜-2层',
        composition: '环氧树脂、固化剂',
        notes: '陶瓷修复专用，低泛黄',
      },
      {
        name: '矿物颜料-石青',
        category: '颜料',
        manufacturer: '姜思序堂',
        supplier: '传统颜料工坊',
        batchNumber: 'JS-2024-0108',
        lotNumber: 'SQ-2024-01',
        productionDate: new Date('2024-01-08'),
        expiryDate: new Date('2029-01-08'),
        currentStock: 8,
        unit: '克',
        storageLocation: '颜料柜-抽屉3',
        composition: '蓝铜矿研磨',
        notes: '传统书画修复用',
      },
      {
        name: 'B72丙烯酸树脂',
        category: '加固剂',
        manufacturer: 'Kremer',
        supplier: '文物保护材料中心',
        batchNumber: 'KRM-B72-2023',
        lotNumber: 'B72-115',
        productionDate: new Date('2023-06-20'),
        expiryDate: new Date('2028-06-20'),
        currentStock: 120,
        unit: '克',
        storageLocation: '化学品柜-1层',
        composition: '乙基丙烯酸甲酯共聚物',
        notes: '青铜缓蚀加固',
      },
      {
        name: '脱酸剂(氢氧化钙)',
        category: '脱酸材料',
        manufacturer: 'Zecchi',
        supplier: '意大利润德商行',
        batchNumber: 'ZCC-CA2024',
        lotNumber: 'CA-0456',
        productionDate: new Date('2024-02-10'),
        expiryDate: new Date('2027-02-10'),
        currentStock: 5,
        unit: '升',
        storageLocation: '化学品柜-3层',
        notes: '纸质文物脱酸，低库存',
      },
    ];

    for (const m of materials) {
      await this.materialRepo.save(this.materialRepo.create(m));
    }

    this.logger.log('Demo data seeded successfully');
  }
}
