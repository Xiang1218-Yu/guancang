import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { PlanStatus } from './enums';

/** 修复计划 */
@Entity('restoration_plans')
export class RestorationPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  artifactId: string;

  /** 同一藏品下的计划版本号 */
  @Column({ type: 'int' })
  version: number;

  @Column()
  title: string;

  @Column({ type: 'text' })
  objective: string;

  @Column({ type: 'varchar', default: PlanStatus.DRAFT })
  status: PlanStatus;

  @Column({ type: 'uuid' })
  createdById: string;

  @Column()
  createdByName: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
