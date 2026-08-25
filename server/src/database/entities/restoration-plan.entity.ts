import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { User } from './user.entity';
import { PlanPhase } from './plan-phase.entity';
import { Approval } from './approval.entity';
import { PlanStatus } from '../enums';

// 修复计划：一件藏品可有多版计划（退回后再提交会产生新一轮审批，版本号递增）
@Entity('restoration_plans')
export class RestorationPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  summary: string;

  @Column({ type: 'varchar', length: 20, default: PlanStatus.DRAFT })
  status: PlanStatus;

  // 版本号：每次提交审批 +1，用于追溯「为什么采用这个方案」
  @Column({ type: 'int', default: 1 })
  version: number;

  @Column('uuid')
  createdById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdById' })
  createdBy: User;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date;

  // orphanedRowAction: 保存计划时自动删除不再关联的旧阶段记录（工作区阶段清理）
  @OneToMany(() => PlanPhase, (phase) => phase.plan, { cascade: true, orphanedRowAction: 'delete' })
  phases: PlanPhase[];

  @OneToMany(() => Approval, (approval) => approval.plan, { cascade: false })
  approvals: Approval[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
