import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RestorationPlan } from './restoration-plan.entity';
import { RestorationStep } from './restoration-step.entity';
import { User } from './user.entity';
import { Collection } from './collection.entity';

export enum OperationType {
  STEP_STARTED = 'step_started',
  STEP_COMPLETED = 'step_completed',
  MATERIAL_APPLIED = 'material_applied',
  OBSERVATION_RECORDED = 'observation_recorded',
  DAMAGE_NOTED = 'damage_noted',
  PLAN_SUBMITTED = 'plan_submitted',
  PLAN_APPROVED = 'plan_approved',
  PLAN_REJECTED = 'plan_rejected',
  PLAN_RETURNED = 'plan_returned',
  PLAN_RESUBMITTED = 'plan_resubmitted',
  PLAN_COMPLETED = 'plan_completed',
  OTHER = 'other',
}

@Entity('operation_logs')
export class OperationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: OperationType })
  operationType: OperationType;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', nullable: true })
  details?: Record<string, unknown>;

  @Column({ nullable: true })
  imageUrl?: string;

  @ManyToOne(() => User, (u) => u.operationLogs)
  @JoinColumn({ name: 'operatorId' })
  operator?: User;

  @Column()
  operatorId: string;

  @ManyToOne(() => RestorationPlan, (p) => p.operationLogs, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan?: RestorationPlan;

  @Column({ nullable: true })
  planId?: string;

  @ManyToOne(() => RestorationStep, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'stepId' })
  step?: RestorationStep;

  @Column({ nullable: true })
  stepId?: string;

  @ManyToOne(() => Collection, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection?: Collection;

  @Column({ nullable: true })
  collectionId?: string;

  @CreateDateColumn()
  operatedAt: Date;
}
