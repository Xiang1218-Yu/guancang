import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import { entities } from '../entities';
import {
  User,
  Collection,
  Assessment,
  RestorationPlan,
  PlanPhase,
  ApprovalRequest,
  ApprovalStep,
  MaterialBatch,
  OperationLog,
  EnvironmentObservation,
} from '../entities';
import {
  ApprovalDecision,
  ApprovalStatus,
  CollectionStatus,
  PhaseStatus,
  PlanStatus,
  UserRole,
} from '../common/enums';

dotenv.config();

async function main() {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'guancang',
    entities,
    synchronize: true,
  });
  await ds.initialize();
  console.log('数据库已连接，开始写入种子数据...');

  const userRepo = ds.getRepository(User);

  const usersSeed = [
    { username: 'restorer', password: 'pass123', displayName: '林修远(修复师)', role: UserRole.RESTORER, email: 'restorer@museum.cn' },
    { username: 'manager', password: 'pass123', displayName: '苏文清(藏品管理员)', role: UserRole.MANAGER, email: 'manager@museum.cn' },
    { username: 'committee', password: 'pass123', displayName: '陈学者(学术委员会)', role: UserRole.COMMITTEE, email: 'committee@museum.cn' },
    { username: 'admin', password: 'pass123', displayName: '系统管理员', role: UserRole.ADMIN, email: 'admin@museum.cn' },
  ];
  for (const u of usersSeed) {
    const exists = await userRepo.findOne({ where: { username: u.username } });
    if (!exists) {
      await userRepo.save(
        userRepo.create({
          username: u.username,
          displayName: u.displayName,
          role: u.role,
          email: u.email,
          passwordHash: await bcrypt.hash(u.password, 10),
        }),
      );
      console.log(`  + 用户 ${u.username} / ${u.password}`);
    }
  }

  const colRepo = ds.getRepository(Collection);
  if ((await colRepo.count()) === 0) {
    // 材料批次
    const matRepo = ds.getRepository(MaterialBatch);
    const glue = await matRepo.save(
      matRepo.create({
        batchNumber: 'ADH-2026-001',
        name: '可逆性动物胶粘合剂',
        category: '粘合剂',
        supplier: '文物修复材料研究所',
        specification: '兔皮胶 10% 水溶液，pH 6.5',
        productionDate: '2026-01-10',
        expiryDate: '2026-12-31',
        quantity: 500,
        unit: 'ml',
        note: '用于绢本书画托裱',
        registeredBy: '林修远(修复师)',
      }),
    );
    const filler = await matRepo.save(
      matRepo.create({
        batchNumber: 'FIL-2026-007',
        name: '矿物质补配填料',
        category: '填料',
        supplier: '国瓷材料厂',
        specification: '高岭土 + 碳酸钙，粒径 200 目',
        productionDate: '2026-02-01',
        expiryDate: '2028-02-01',
        quantity: 2000,
        unit: 'g',
        registeredBy: '林修远(修复师)',
      }),
    );

    // 藏品
    const painting = await colRepo.save(
      colRepo.create({
        accessionNumber: 'GC-SH-000128',
        name: '明代绢本设色山水图轴',
        category: '书画',
        era: '明代',
        material: '绢本、矿物颜料',
        dimensions: '纵 168cm × 横 82cm',
        location: '书画库房 A-03',
        description: '画面多处折痕、局部绢丝断裂，颜料层轻微起翘。',
        status: CollectionStatus.RESTORING,
        createdBy: '苏文清(藏品管理员)',
      }),
    );

    // 状况评估
    const assessRepo = ds.getRepository(Assessment);
    const assessment = await assessRepo.save(
      assessRepo.create({
        collectionId: painting.id,
        title: '入库状况评估',
        summary: '整体保存中等，主要病害为折痕与绢丝断裂，建议尽快托裱加固。',
        conditions: [
          { type: '折痕', severity: 'high', location: '画心中部', note: '横向贯穿折痕 3 处' },
          { type: '绢丝断裂', severity: 'medium', location: '右下角', note: '约 5cm' },
          { type: '颜料起翘', severity: 'low', location: '山石局部' },
        ],
        riskLevel: 'high',
        imageIds: [],
        assessedBy: '林修远(修复师)',
      }),
    );

    // 修复计划 + 阶段
    const planRepo = ds.getRepository(RestorationPlan);
    const phaseRepo = ds.getRepository(PlanPhase);
    const plan = await planRepo.save(
      planRepo.create({
        collectionId: painting.id,
        title: '明代绢本山水图轴托裱修复方案',
        objective: '消除折痕、加固断裂绢丝、稳定颜料层，恢复可展陈状态。',
        rationale:
          '基于状况评估，折痕与绢丝断裂已威胁画心结构稳定；采用可逆性动物胶托裱可在最小干预下加固，且符合可逆性修复原则。',
        assessmentId: assessment.id,
        status: PlanStatus.APPROVED,
        version: 2,
        createdBy: '林修远(修复师)',
      }),
    );
    await phaseRepo.save([
      phaseRepo.create({ planId: plan.id, sequence: 1, name: '清洁除尘', description: '软毛刷及吸尘去除画面浮尘', method: '干式清洁', estimatedDays: 2, status: PhaseStatus.COMPLETED }),
      phaseRepo.create({ planId: plan.id, sequence: 2, name: '揭裱与加固', description: '揭除旧命纸，托裱新命纸加固', method: '湿托裱', plannedMaterials: '可逆性动物胶粘合剂', estimatedDays: 7, status: PhaseStatus.IN_PROGRESS }),
      phaseRepo.create({ planId: plan.id, sequence: 3, name: '全色补配', description: '缺损处随色补配', method: '矿物颜料随色', plannedMaterials: '矿物质补配填料', estimatedDays: 5, status: PhaseStatus.PENDING }),
    ]);

    // 审批（两轮：第一轮被退回，第二轮通过）
    const reqRepo = ds.getRepository(ApprovalRequest);
    const stepRepo = ds.getRepository(ApprovalStep);

    const req1 = await reqRepo.save(
      reqRepo.create({
        planId: plan.id,
        planVersion: 1,
        status: ApprovalStatus.RETURNED,
        currentStep: 1,
        submittedBy: '林修远(修复师)',
        note: '首次提交，请审阅托裱方案。',
      }),
    );
    await stepRepo.save([
      stepRepo.create({ requestId: req1.id, sequence: 1, approverRole: UserRole.MANAGER, decision: ApprovalDecision.RETURN, decidedBy: '苏文清(藏品管理员)', comment: '请补充命纸材料来源与可逆性说明。', decidedAt: new Date() }),
      stepRepo.create({ requestId: req1.id, sequence: 2, approverRole: UserRole.COMMITTEE, decision: ApprovalDecision.PENDING }),
    ]);

    const req2 = await reqRepo.save(
      reqRepo.create({
        planId: plan.id,
        planVersion: 2,
        status: ApprovalStatus.APPROVED,
        currentStep: 2,
        submittedBy: '林修远(修复师)',
        note: '已补充材料可逆性说明，重新提交。',
      }),
    );
    await stepRepo.save([
      stepRepo.create({ requestId: req2.id, sequence: 1, approverRole: UserRole.MANAGER, decision: ApprovalDecision.APPROVE, decidedBy: '苏文清(藏品管理员)', comment: '材料说明完备，同意。', decidedAt: new Date() }),
      stepRepo.create({ requestId: req2.id, sequence: 2, approverRole: UserRole.COMMITTEE, decision: ApprovalDecision.APPROVE, decidedBy: '陈学者(学术委员会)', comment: '方案符合可逆性原则，批准执行。', decidedAt: new Date() }),
    ]);

    // 操作日志（关联材料批次）
    const logRepo = ds.getRepository(OperationLog);
    await logRepo.save([
      logRepo.create({
        collectionId: painting.id,
        planId: plan.id,
        action: '画面干式清洁',
        detail: '使用软毛刷去除画心浮尘，未见颜料脱落。',
        performedAt: new Date(Date.now() - 6 * 86400000),
        performedBy: '林修远(修复师)',
        materialBatchIds: [],
        materialUsage: [],
      }),
      logRepo.create({
        collectionId: painting.id,
        planId: plan.id,
        action: '托裱加固',
        detail: '揭除旧命纸后以动物胶托裱新命纸，折痕基本消除。',
        performedAt: new Date(Date.now() - 2 * 86400000),
        performedBy: '林修远(修复师)',
        materialBatchIds: [glue.id],
        materialUsage: [{ batchId: glue.id, quantity: 120, unit: 'ml' }],
      }),
    ]);

    // 环境观测
    const envRepo = ds.getRepository(EnvironmentObservation);
    await envRepo.save([
      envRepo.create({ collectionId: painting.id, location: '书画修复室', temperature: 21.5, humidity: 55, illuminance: 120, uv: 20, outOfRange: false, observedAt: new Date(Date.now() - 5 * 86400000), observedBy: '林修远(修复师)' }),
      envRepo.create({ collectionId: painting.id, location: '书画修复室', temperature: 26.8, humidity: 68, illuminance: 260, uv: 90, outOfRange: true, note: '空调故障，温湿度与光照短时超标', observedAt: new Date(Date.now() - 1 * 86400000), observedBy: '苏文清(藏品管理员)' }),
    ]);

    // 第二件藏品（评估阶段）
    await colRepo.save(
      colRepo.create({
        accessionNumber: 'GC-BR-000455',
        name: '战国青铜错金带钩',
        category: '青铜器',
        era: '战国',
        material: '青铜、金',
        dimensions: '长 12.6cm',
        location: '青铜库房 B-11',
        description: '表面有害锈(粉状锈)扩散，错金局部脱落。',
        status: CollectionStatus.ASSESSING,
        createdBy: '苏文清(藏品管理员)',
      }),
    );

    console.log('  + 已创建示例藏品、评估、计划、审批、材料、操作日志与环境观测');
  }

  await ds.destroy();
  console.log('种子数据写入完成。');
}

main().catch((e) => {
  console.error('种子写入失败:', e);
  process.exit(1);
});
