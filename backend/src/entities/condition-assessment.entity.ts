import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Collection } from './collection.entity';
import { User } from './user.entity';

export enum DamageSeverity {
  NONE = 'none',
  MINOR = 'minor',
  MODERATE = 'moderate',
  SEVERE = 'severe',
  CRITICAL = 'critical',
}

@Entity('condition_assessments')
export class ConditionAssessment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  summary: string;

  @Column({ type: 'text', nullable: true })
  damageDescription?: string;

  @Column({ type: 'enum', enum: DamageSeverity, default: DamageSeverity.MINOR })
  overallSeverity: DamageSeverity;

  @Column({ type: 'text', nullable: true })
  structuralCondition?: string;

  @Column({ type: 'text', nullable: true })
  surfaceCondition?: string;

  @Column({ type: 'text', nullable: true })
  previousRestorations?: string;

  @Column({ type: 'text', nullable: true })
  recommendations?: string;

  @Column({ type: 'jsonb', nullable: true })
  damageAreas?: Record<string, unknown>;

  @ManyToOne(() => Collection, (c) => c.assessments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection?: Collection;

  @Column()
  collectionId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assessorId' })
  assessor?: User;

  @Column()
  assessorId: string;

  @CreateDateColumn()
  assessmentDate: Date;

  @CreateDateColumn()
  createdAt: Date;
}
