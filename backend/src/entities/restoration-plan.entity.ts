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
import { Collection } from './collection.entity';
import { User } from './user.entity';
import { RestorationStep } from './restoration-step.entity';
import { Approval } from './approval.entity';
import { OperationLog } from './operation-log.entity';
import { MaterialUsage } from './material-usage.entity';

export enum PlanStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  REVISION_REQUIRED = 'revision_required',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

@Entity('restoration_plans')
export class RestorationPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  summary?: string;

  @Column({ type: 'text', nullable: true })
  objective?: string;

  @Column({ type: 'enum', enum: PlanStatus, default: PlanStatus.DRAFT })
  status: PlanStatus;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'text', nullable: true })
  riskAssessment?: string;

  @Column({ type: 'text', nullable: true })
  expectedOutcome?: string;

  @Column({ type: 'date', nullable: true })
  startDate?: Date;

  @Column({ type: 'date', nullable: true })
  expectedEndDate?: Date;

  @Column({ type: 'date', nullable: true })
  completedDate?: Date;

  @ManyToOne(() => Collection, (c) => c.plans, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection?: Collection;

  @Column()
  collectionId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'authorId' })
  author?: User;

  @Column({ nullable: true })
  authorId?: string;

  @ManyToOne(() => RestorationPlan, { nullable: true })
  @JoinColumn({ name: 'previousVersionId' })
  previousVersion?: RestorationPlan;

  @Column({ nullable: true })
  previousVersionId?: string;

  @OneToMany(() => RestorationStep, (s) => s.plan, { cascade: true })
  steps: RestorationStep[];

  @OneToMany(() => Approval, (a) => a.plan, { cascade: true })
  approvals: Approval[];

  @OneToMany(() => OperationLog, (o) => o.plan, { cascade: true })
  operationLogs: OperationLog[];

  @OneToMany(() => MaterialUsage, (m) => m.plan, { cascade: true })
  materialUsages: MaterialUsage[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
