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
import { User } from './user.entity';
import { CollectionImage } from './collection-image.entity';
import { ConditionAssessment } from './condition-assessment.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { EnvironmentObservation } from './environment-observation.entity';

export enum CollectionStatus {
  ACTIVE = 'active',
  UNDER_RESTORATION = 'under_restoration',
  COMPLETED = 'completed',
  ARCHIVED = 'archived',
}

@Entity('collections')
export class Collection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  accessionNumber: string;

  @Column()
  title: string;

  @Column({ nullable: true, type: 'text' })
  description?: string;

  @Column({ nullable: true })
  dynasty?: string;

  @Column({ nullable: true })
  category?: string;

  @Column({ nullable: true })
  material?: string;

  @Column({ nullable: true })
  dimensions?: string;

  @Column({ type: 'enum', enum: CollectionStatus, default: CollectionStatus.ACTIVE })
  status: CollectionStatus;

  @Column({ nullable: true })
  location?: string;

  @Column({ type: 'date', nullable: true })
  acquisitionDate?: Date;

  @ManyToOne(() => User, (u) => u.managedCollections, { nullable: true })
  @JoinColumn({ name: 'managerId' })
  manager?: User;

  @Column({ nullable: true })
  managerId?: string;

  @OneToMany(() => CollectionImage, (img) => img.collection, { cascade: true })
  images: CollectionImage[];

  @OneToMany(() => ConditionAssessment, (a) => a.collection, { cascade: true })
  assessments: ConditionAssessment[];

  @OneToMany(() => RestorationPlan, (p) => p.collection, { cascade: true })
  plans: RestorationPlan[];

  @OneToMany(() => EnvironmentObservation, (e) => e.collection, { cascade: true })
  environmentObservations: EnvironmentObservation[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
