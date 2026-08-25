import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../../entities/user.entity';
import { Artifact } from '../../entities/artifact.entity';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { PlanStage } from '../../entities/plan-stage.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { ApprovalTask } from '../../entities/approval-task.entity';
import { ApprovalStep } from '../../entities/approval-step.entity';
import {
  ApprovalDecision,
  ApprovalTaskStatus,
  ArtifactStatus,
  ConditionLevel,
  PlanStatus,
  UserRole,
} from '../../entities/enums';

/**
 * 启动种子：无任何用户时初始化账号与演示数据
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const count = await this.users.count();
    if (count > 0) return;
    this.logger.log('检测到空库，开始初始化种子数据…');
    await this.dataSource.transaction(async (m) => {
      // 1. 账号（密码均为 123456）
      const passwordHash = bcrypt.hashSync('123456', 10);
      const restorer = await m.save(
        m.create(User, {
          username: 'restorer',
          passwordHash,
          displayName: '王修复',
          role: UserRole.RESTORER,
        }),
      );
      const registrar = await m.save(
        m.create(User, {
          username: 'registrar',
          passwordHash,
          displayName: '李管理',
          role: UserRole.REGISTRAR,
        }),
      );
      await m.save(
        m.create(User, {
          username: 'committee',
          passwordHash,
          displayName: '陈委员',
          role: UserRole.COMMITTEE,
        }),
      );

      // 2. 藏品
      const artifact1 = await m.save(
        m.create(Artifact, {
          accessionNo: 'GC-0001',
          name: '青花缠枝莲纹梅瓶',
          category: '瓷器',
          period: '明代永乐',
          material: '瓷',
          location: '一号库房 A-03',
          description: '小口、短颈、丰肩，通体青花缠枝莲纹，腹部有冲线。',
          status: ArtifactStatus.UNDER_ASSESSMENT,
        }),
      );
      await m.save(
        m.create(Artifact, {
          accessionNo: 'GC-0002',
          name: '鎏金铜释迦牟尼坐像',
          category: '金属器',
          period: '清代乾隆',
          material: '铜鎏金',
          location: '二号库房 B-11',
          description: '结跏趺坐，鎏金保存较好，底座局部有绿锈。',
          status: ArtifactStatus.IN_STORAGE,
        }),
      );

      // 3. 材料批次
      const batch1 = await m.save(
        m.create(MaterialBatch, {
          name: '环氧树脂修复胶',
          materialType: '粘接剂',
          batchNo: 'B2024-001',
          supplier: '文保材料厂',
          producedAt: '2024-03-01',
          expiresAt: '2026-03-01',
          note: '低粘度型，适用于瓷器粘接',
          registeredById: registrar.id,
          registeredByName: registrar.displayName,
        }),
      );
      await m.save(
        m.create(MaterialBatch, {
          name: '矿物颜料-石青',
          materialType: '颜料',
          batchNo: 'B2024-002',
          supplier: '传统颜料作坊',
          producedAt: '2024-05-10',
          note: '用于补绘配色',
          registeredById: registrar.id,
          registeredByName: registrar.displayName,
        }),
      );
      const batch3 = await m.save(
        m.create(MaterialBatch, {
          name: '无酸棉纸',
          materialType: '纸张',
          batchNo: 'B2024-003',
          supplier: '档案用品公司',
          producedAt: '2024-01-15',
          expiresAt: '2029-01-15',
          note: '修复隔离与包装用',
          registeredById: registrar.id,
          registeredByName: registrar.displayName,
        }),
      );

      // 4. 环境观测记录
      const readingsSeed = [
        { location: '一号库房 A-03', temperature: 20.5, humidity: 55.2, lightLux: 48.5, note: '晨间例行观测' },
        { location: '一号库房 A-03', temperature: 21.1, humidity: 54.8, lightLux: 50.0, note: '午间例行观测' },
        { location: '一号库房 A-03', temperature: 20.8, humidity: 56.1, lightLux: 45.3, note: '湿度略升，持续观察' },
        { location: '二号库房 B-11', temperature: 19.9, humidity: 52.4, lightLux: 38.0, note: '金属器库区例行观测' },
      ];
      for (const r of readingsSeed) {
        await m.save(
          m.create(EnvironmentReading, {
            ...r,
            artifactId: r.location.startsWith('一号') ? artifact1.id : undefined,
            observedById: restorer.id,
            observedByName: restorer.displayName,
          }),
        );
      }

      // 5. 状况评估（针对藏品 1）
      await m.save(
        m.create(ConditionReport, {
          artifactId: artifact1.id,
          authorId: restorer.id,
          authorName: restorer.displayName,
          conditionLevel: ConditionLevel.POOR,
          findings:
            '腹部有一道约 12cm 冲线，口沿处有两处磕缺，釉面局部磨蚀；整体结构尚稳定，无继续开裂迹象。',
          recommendations: '建议先进行表面清洗，再对冲线部位进行粘接加固，磕缺处酌情补配。',
          imageKeys: [],
        }),
      );

      // 6. 修复计划（已提交，审批中，处于 COMMITTEE 终审步）
      const plan = await m.save(
        m.create(RestorationPlan, {
          artifactId: artifact1.id,
          version: 1,
          title: '梅瓶清洗与冲线粘接修复计划',
          objective: '在不改变原貌的前提下完成表面清洗与冲线加固，恢复陈列稳定性。',
          status: PlanStatus.IN_APPROVAL,
          createdById: restorer.id,
          createdByName: restorer.displayName,
        }),
      );
      const stage1 = await m.save(
        m.create(PlanStage, {
          planId: plan.id,
          sequence: 1,
          name: '表面清洗',
          description: '使用去离子水与软毛刷去除表面浮尘与旧修复残留。',
          method: '去离子水湿洗',
          plannedStart: '2025-09-01',
          plannedEnd: '2025-09-05',
        }),
      );
      const stage2 = await m.save(
        m.create(PlanStage, {
          planId: plan.id,
          sequence: 2,
          name: '冲线粘接加固',
          description: '对冲线部位注入低粘度环氧胶并加压固化。',
          method: '环氧树脂粘接',
          plannedStart: '2025-09-08',
          plannedEnd: '2025-09-12',
        }),
      );
      await m.save(
        m.create(PlanMaterial, {
          planId: plan.id,
          stageId: stage2.id,
          materialBatchId: batch1.id,
          quantity: 2,
          unit: '支',
        }),
      );
      await m.save(
        m.create(PlanMaterial, {
          planId: plan.id,
          stageId: stage1.id,
          materialBatchId: batch3.id,
          quantity: 10,
          unit: '张',
        }),
      );

      // 7. 审批任务：初审已通过，待委员会终审
      const task = await m.save(
        m.create(ApprovalTask, {
          planId: plan.id,
          submittedById: restorer.id,
          submittedByName: restorer.displayName,
          status: ApprovalTaskStatus.PENDING,
          currentStep: 2,
        }),
      );
      await m.save([
        m.create(ApprovalStep, {
          taskId: task.id,
          stepOrder: 1,
          role: UserRole.REGISTRAR,
          decision: ApprovalDecision.APPROVE,
          comment: '初审通过，修复方案与用料合理。',
          decidedById: registrar.id,
          decidedByName: registrar.displayName,
          decidedAt: new Date(),
        }),
        m.create(ApprovalStep, {
          taskId: task.id,
          stepOrder: 2,
          role: UserRole.COMMITTEE,
        }),
      ]);
    });
    this.logger.log('种子数据初始化完成（账号：restorer / registrar / committee，密码 123456）');
  }
}
