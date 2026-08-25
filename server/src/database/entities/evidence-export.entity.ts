import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { User } from './user.entity';
import { ExportStatus } from '../enums';

// 证据导出：把一件藏品的档案、影像、评估、计划、审批、材料、环境、复查聚合成证据包
@Entity('evidence_exports')
export class EvidenceExport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  // 可选：只导出某一版计划相关证据
  @Column('uuid', { nullable: true })
  planId: string;

  @ManyToOne(() => RestorationPlan)
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  @Column({ type: 'varchar', length: 20, default: ExportStatus.PENDING })
  status: ExportStatus;

  @Column({ length: 512, nullable: true })
  jsonKey: string;

  @Column({ length: 512, nullable: true })
  markdownKey: string;

  @Column({ type: 'bigint', default: 0 })
  fileSize: number;

  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @Column('uuid')
  requestedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'requestedById' })
  requestedBy: User;

  @CreateDateColumn()
  createdAt: Date;
}
