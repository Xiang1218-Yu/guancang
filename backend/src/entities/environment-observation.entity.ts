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

@Entity('environment_observations')
export class EnvironmentObservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'float', nullable: true })
  temperature?: number;

  @Column({ type: 'float', nullable: true })
  humidity?: number;

  @Column({ type: 'float', nullable: true })
  luxLevel?: number;

  @Column({ type: 'float', nullable: true })
  uvLevel?: number;

  @Column({ type: 'float', nullable: true })
  airQuality?: number;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'jsonb', nullable: true })
  readings?: Record<string, unknown>;

  @Column({ nullable: true })
  observationLocation?: string;

  @ManyToOne(() => Collection, (c) => c.environmentObservations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection?: Collection;

  @Column()
  collectionId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'observerId' })
  observer?: User;

  @Column()
  observerId: string;

  @CreateDateColumn()
  observedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
