import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { User } from './user.entity';

// 环境观测：温湿度等环境数据，修复方案审批与复查时作为证据关联
@Entity('environment_observations')
export class EnvironmentObservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  @Column({ type: 'timestamptz' })
  observedAt: Date;

  // 温度（℃）
  @Column({ type: 'numeric', precision: 6, scale: 2 })
  temperature: number;

  // 相对湿度（%RH）
  @Column({ type: 'numeric', precision: 6, scale: 2 })
  humidity: number;

  // 光照（lux），可选
  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true })
  lightLevel: number;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column('uuid')
  observerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'observerId' })
  observer: User;

  @CreateDateColumn()
  createdAt: Date;
}
