import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { PlanStatus } from '../common/enums';
import { Collection } from './collection.entity';
import { PlanPhase } from './plan-phase.entity';
import { ApprovalRequest } from './approval-request.entity';

/** 修复计划：分阶段编制，可提交审批、退回再提交 */
@Entity('restoration_plans')
export class RestorationPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  collectionId: string;

  @ManyToOne(() => Collection, (c) => c.plans, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  @Column()
  title: string;

  /** 修复目标与总体方案 */
  @Column({ type: 'text', nullable: true })
  objective: string;

  /** 方案理由：为什么采用该方案（证据链关键） */
  @Column({ type: 'text', nullable: true })
  rationale: string;

  /** 关联的状况评估 id */
  @Column({ nullable: true })
  assessmentId: string;

  @Column({ type: 'enum', enum: PlanStatus, default: PlanStatus.DRAFT })
  status: PlanStatus;

  /** 版本号，每次退回再提交递增 */
  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ nullable: true })
  createdBy: string;

  @OneToMany(() => PlanPhase, (p) => p.plan, { cascade: true })
  phases: PlanPhase[];

  @OneToMany(() => ApprovalRequest, (a) => a.plan)
  approvals: ApprovalRequest[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
