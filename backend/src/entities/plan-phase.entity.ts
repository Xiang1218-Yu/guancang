import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { PhaseStatus } from '../common/enums';
import { RestorationPlan } from './restoration-plan.entity';

/** 修复计划中的一个阶段 */
@Entity('plan_phases')
export class PlanPhase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  planId: string;

  @ManyToOne(() => RestorationPlan, (p) => p.phases, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  /** 阶段序号 */
  @Column({ type: 'int', default: 1 })
  sequence: number;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  /** 拟采用的方法/技术 */
  @Column({ type: 'text', nullable: true })
  method: string;

  /** 拟使用的材料说明 */
  @Column({ type: 'text', nullable: true })
  plannedMaterials: string;

  /** 预计工期（天） */
  @Column({ type: 'int', default: 0 })
  estimatedDays: number;

  @Column({ type: 'enum', enum: PhaseStatus, default: PhaseStatus.PENDING })
  status: PhaseStatus;
}
