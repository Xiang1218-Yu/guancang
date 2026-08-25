import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Approval } from './approval.entity';
import { User } from './user.entity';

export enum AuditAction {
  APPROVAL_REQUESTED = 'approval_requested',
  APPROVAL_GRANTED = 'approval_granted',
  APPROVAL_REJECTED = 'approval_rejected',
  APPROVAL_RETURNED = 'approval_returned',
  PLAN_RESUBMITTED = 'plan_resubmitted',
  PLAN_VERSION_CREATED = 'plan_version_created',
  STATUS_CHANGED = 'status_changed',
}

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: AuditAction })
  action: AuditAction;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', nullable: true })
  previousState?: Record<string, unknown>;

  @Column({ type: 'jsonb', nullable: true })
  newState?: Record<string, unknown>;

  @ManyToOne(() => Approval, (a) => a.auditLogs, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'approvalId' })
  approval?: Approval;

  @Column({ nullable: true })
  approvalId?: string;

  @Column({ nullable: true })
  planId?: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'actorId' })
  actor?: User;

  @Column({ nullable: true })
  actorId?: string;

  @Column({ nullable: true })
  ipAddress?: string;

  @Column({ nullable: true })
  userAgent?: string;

  @CreateDateColumn()
  timestamp: Date;
}
