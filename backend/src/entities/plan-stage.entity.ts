import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** 修复计划阶段 */
@Entity('plan_stages')
export class PlanStage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  planId: string;

  @Column({ type: 'int' })
  sequence: number;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  /** 修复工艺 */
  @Column({ nullable: true })
  method?: string;

  @Column({ type: 'date', nullable: true })
  plannedStart?: string;

  @Column({ type: 'date', nullable: true })
  plannedEnd?: string;
}
