import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { RestorationPlan } from './restoration-plan.entity';
import { User } from './user.entity';
import { AuditLog } from './audit-log.entity';

export enum ApprovalDecision {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  RETURNED_FOR_REVISION = 'returned_for_revision',
}

export enum ApprovalStage {
  COLLECTION_MANAGER = 'collection_manager',
  COMMITTEE = 'committee',
  FINAL = 'final',
}

@Entity('approvals')
export class Approval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: ApprovalStage })
  stage: ApprovalStage;

  @Column({ type: 'enum', enum: ApprovalDecision, default: ApprovalDecision.PENDING })
  decision: ApprovalDecision;

  @Column({ type: 'text', nullable: true })
  comments?: string;

  @Column({ type: 'text', nullable: true })
  conditions?: string;

  @ManyToOne(() => RestorationPlan, (p) => p.approvals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  @Column()
  planId: string;

  @ManyToOne(() => User, (u) => u.approvals)
  @JoinColumn({ name: 'reviewerId' })
  reviewer?: User;

  @Column({ nullable: true })
  reviewerId?: string;

  @Column({ type: 'int', default: 1 })
  round: number;

  @OneToMany(() => AuditLog, (a) => a.approval, { cascade: true })
  auditLogs: AuditLog[];

  @CreateDateColumn()
  requestedAt: Date;

  @Column({ nullable: true })
  decidedAt?: Date;
}
