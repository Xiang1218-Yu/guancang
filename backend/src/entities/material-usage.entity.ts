import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Material } from './material.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { RestorationStep } from './restoration-step.entity';

@Entity('material_usages')
export class MaterialUsage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'float' })
  quantity: number;

  @Column({ nullable: true })
  unit?: string;

  @Column({ type: 'text', nullable: true })
  purpose?: string;

  @ManyToOne(() => Material, (m) => m.usages, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'materialId' })
  material?: Material;

  @Column()
  materialId: string;

  @ManyToOne(() => RestorationPlan, (p) => p.materialUsages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planId' })
  plan?: RestorationPlan;

  @Column()
  planId: string;

  @ManyToOne(() => RestorationStep, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'stepId' })
  step?: RestorationStep;

  @Column({ nullable: true })
  stepId?: string;

  @CreateDateColumn()
  usedAt: Date;
}
