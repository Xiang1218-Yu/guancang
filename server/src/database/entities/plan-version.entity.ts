import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { RestorationPlan } from './restoration-plan.entity';
import { User } from './user.entity';

// 计划版本快照：每次提交审批时固化，此后不可变。
// 审批意见、复查与证据导出均引用对应版本，保证「审批的到底是哪一版方案」可精确回溯。
@Entity('plan_versions')
@Index('uq_plan_version', ['planId', 'version'], { unique: true })
export class PlanVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  planId: string;

  @ManyToOne(() => RestorationPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  // 版本号（与审批轮次一致，从 1 开始）
  @Column({ type: 'int' })
  version: number;

  // 固化的计划标题 / 概述
  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  summary: string;

  // 固化的分阶段方案：[{ sequence, name, objective, steps, plannedMaterials, plannedStartDate, plannedEndDate }]
  @Column({ type: 'jsonb' })
  phasesSnapshot: Record<string, any>[];

  @Column('uuid')
  submittedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'submittedById' })
  submittedBy: User;

  // 该版本对应的审批流程 id
  @Column('uuid', { nullable: true })
  approvalId: string;

  @Column({ type: 'timestamptz' })
  submittedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
