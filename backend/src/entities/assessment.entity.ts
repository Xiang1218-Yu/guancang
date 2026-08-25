import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Collection } from './collection.entity';

/** 状况评估：记录藏品当前病害/损伤情况 */
@Entity('assessments')
export class Assessment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  collectionId: string;

  @ManyToOne(() => Collection, (c) => c.assessments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  @Column()
  title: string;

  /** 综合评估结论 */
  @Column({ type: 'text', nullable: true })
  summary: string;

  /** 病害/损伤明细：[{type, severity, location, note}] */
  @Column({ type: 'jsonb', default: [] })
  conditions: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    location: string;
    note?: string;
  }>;

  /** 总体风险等级 */
  @Column({ default: 'medium' })
  riskLevel: 'low' | 'medium' | 'high';

  /** 关联的检查影像 id 列表 */
  @Column({ type: 'jsonb', default: [] })
  imageIds: string[];

  @Column({ nullable: true })
  assessedBy: string;

  @CreateDateColumn()
  createdAt: Date;
}
