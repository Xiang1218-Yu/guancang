import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { User } from './user.entity';

// 材料批次：黏合剂、颜料、绢帛、清洗剂等的批号登记，支撑材料追溯
@Entity('material_batches')
export class MaterialBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  // 可关联到具体修复计划（批准后领用登记）
  @Column('uuid', { nullable: true })
  planId: string;

  @ManyToOne(() => RestorationPlan)
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  // 材料名称，如「骨胶」「矿物颜料-石青」
  @Column({ length: 200 })
  name: string;

  // 批号 / 生产批次
  @Column({ length: 128 })
  batchNo: string;

  @Column({ length: 200, nullable: true })
  manufacturer: string;

  @Column({ length: 200, nullable: true })
  specification: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  quantity: number;

  @Column({ length: 32, default: '件' })
  unit: string;

  @Column({ type: 'date', nullable: true })
  receivedDate: string;

  @Column({ type: 'date', nullable: true })
  usedDate: string;

  // 安全信息 / 配伍禁忌
  @Column({ type: 'text', nullable: true })
  safetyNote: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column('uuid')
  registeredById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'registeredById' })
  registeredBy: User;

  @CreateDateColumn()
  createdAt: Date;
}
