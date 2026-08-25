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
import { ApprovalStatus } from '../common/enums';
import { RestorationPlan } from './restoration-plan.entity';
import { ApprovalStep } from './approval-step.entity';

/** 一次针对某修复计划版本发起的多角色审批 */
@Entity('approval_requests')
export class ApprovalRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  planId: string;

  @ManyToOne(() => RestorationPlan, (p) => p.approvals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  /** 审批针对的计划版本 */
  @Column({ type: 'int', default: 1 })
  planVersion: number;

  @Column({ type: 'enum', enum: ApprovalStatus, default: ApprovalStatus.PENDING })
  status: ApprovalStatus;

  /** 当前待处理的步骤序号 */
  @Column({ type: 'int', default: 1 })
  currentStep: number;

  @Column({ nullable: true })
  submittedBy: string;

  /** 申请说明 */
  @Column({ type: 'text', nullable: true })
  note: string;

  @OneToMany(() => ApprovalStep, (s) => s.request, { cascade: true })
  steps: ApprovalStep[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
