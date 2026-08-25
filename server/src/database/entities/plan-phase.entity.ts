import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { RestorationPlan } from './restoration-plan.entity';

// 修复计划的分阶段编制：阶段目标、操作步骤、拟用材料
@Entity('plan_phases')
export class PlanPhase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  planId: string;

  @ManyToOne(() => RestorationPlan, (plan) => plan.phases, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  @Column({ type: 'int' })
  sequence: number;

  @Column({ length: 200 })
  name: string;

  // 阶段目标
  @Column({ type: 'text', nullable: true })
  objective: string;

  // 操作步骤（每行一条）
  @Column({ type: 'text', nullable: true })
  steps: string;

  // 拟用材料
  @Column({ type: 'text', nullable: true })
  plannedMaterials: string;

  @Column({ type: 'date', nullable: true })
  plannedStartDate: string;

  @Column({ type: 'date', nullable: true })
  plannedEndDate: string;
}
