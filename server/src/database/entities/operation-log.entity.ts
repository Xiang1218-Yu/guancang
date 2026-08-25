import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { PlanPhase } from './plan-phase.entity';
import { User } from './user.entity';

// 操作日志：修复师执行的每一步实际操作，关联计划阶段与所用材料批次
@Entity('operation_logs')
export class OperationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  @Column('uuid', { nullable: true })
  planId: string;

  @ManyToOne(() => RestorationPlan)
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  @Column('uuid', { nullable: true })
  phaseId: string;

  @ManyToOne(() => PlanPhase)
  @JoinColumn({ name: 'phaseId' })
  phase: PlanPhase;

  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  // 本次操作使用的材料批次 id 列表
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  materialBatchIds: string[];

  @Column({ type: 'timestamptz' })
  operatedAt: Date;

  @Column('uuid')
  operatorId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'operatorId' })
  operator: User;

  @CreateDateColumn()
  createdAt: Date;
}
