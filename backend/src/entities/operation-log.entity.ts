import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Collection } from './collection.entity';

/** 操作日志：修复过程中的实际操作步骤，关联藏品/阶段/材料批次 */
@Entity('operation_logs')
export class OperationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  /** 关联修复计划 */
  @Column({ nullable: true })
  planId: string;

  /** 关联修复阶段 */
  @Column({ nullable: true })
  phaseId: string;

  /** 使用的材料批次 id 列表 */
  @Column({ type: 'jsonb', default: [] })
  materialBatchIds: string[];

  /** 材料实际用量描述 */
  @Column({ type: 'jsonb', default: [] })
  materialUsage: Array<{ batchId: string; quantity: number; unit: string }>;

  @Column()
  action: string;

  @Column({ type: 'text', nullable: true })
  detail: string;

  /** 操作时间 */
  @Column({ type: 'timestamptz' })
  performedAt: Date;

  @Column({ nullable: true })
  performedBy: string;

  /** 关联影像 id 列表 */
  @Column({ type: 'jsonb', default: [] })
  imageIds: string[];

  @CreateDateColumn()
  createdAt: Date;
}
