import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** 库房/藏品环境观测记录 */
@Entity('environment_readings')
export class EnvironmentReading {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** 可为空，表示仅针对库房的观测 */
  @Column({ type: 'uuid', nullable: true })
  artifactId?: string;

  @Column()
  location: string;

  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true })
  temperature?: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true })
  humidity?: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  lightLux?: number;

  @Column({ type: 'text', nullable: true })
  note?: string;

  @Column({ type: 'uuid' })
  observedById: string;

  @Column()
  observedByName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  observedAt: Date;
}
