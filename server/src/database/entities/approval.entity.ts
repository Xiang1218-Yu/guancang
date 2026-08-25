import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { RestorationPlan } from './restoration-plan.entity';
import { User } from './user.entity';
import { ApprovalStep } from './approval-step.entity';
import { PlanVersion } from './plan-version.entity';
import { ApprovalStatus } from '../enums';

// 一次审批流程（一轮提交对应一条记录；退回再提交会新建一轮）
@Entity('approvals')
export class Approval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  planId: string;

  @ManyToOne(() => RestorationPlan, (plan) => plan.approvals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  // 第几轮审批（从 1 开始）
  @Column({ type: 'int', default: 1 })
  round: number;

  // 本轮提交固化的不可变计划版本快照
  @Column('uuid', { nullable: true })
  planVersionId: string;

  @ManyToOne(() => PlanVersion)
  @JoinColumn({ name: 'planVersionId' })
  planVersion: PlanVersion;

  @Column({ type: 'varchar', length: 20, default: ApprovalStatus.PENDING })
  status: ApprovalStatus;

  @Column('uuid')
  initiatedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'initiatedById' })
  initiatedBy: User;

  @Column({ type: 'text', nullable: true })
  submitNote: string;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date;

  @OneToMany(() => ApprovalStep, (step) => step.approval, { cascade: true })
  steps: ApprovalStep[];

  @CreateDateColumn()
  createdAt: Date;
}
