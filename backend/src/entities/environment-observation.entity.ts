import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Collection } from './collection.entity';

/** 环境观测：温湿度、光照等环境记录 */
@Entity('environment_observations')
export class EnvironmentObservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  collectionId: string;

  @ManyToOne(() => Collection, (c) => c.observations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  /** 观测地点，如展厅/库房/修复室 */
  @Column({ nullable: true })
  location: string;

  /** 温度 ℃ */
  @Column({ type: 'float', nullable: true })
  temperature: number;

  /** 相对湿度 % */
  @Column({ type: 'float', nullable: true })
  humidity: number;

  /** 光照 lux */
  @Column({ type: 'float', nullable: true })
  illuminance: number;

  /** 紫外 µW/lm */
  @Column({ type: 'float', nullable: true })
  uv: number;

  /** 是否超出安全阈值 */
  @Column({ default: false })
  outOfRange: boolean;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({ type: 'timestamptz' })
  observedAt: Date;

  @Column({ nullable: true })
  observedBy: string;

  @CreateDateColumn()
  createdAt: Date;
}
