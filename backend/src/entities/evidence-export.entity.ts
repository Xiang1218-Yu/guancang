import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

/** 证据导出记录：一次针对藏品的完整证据链快照 */
@Entity('evidence_exports')
export class EvidenceExport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  collectionId: string;

  @Column()
  title: string;

  /** 完整证据链快照（JSON） */
  @Column({ type: 'jsonb', default: {} })
  snapshot: Record<string, any>;

  /** 导出对象在存储中的 key（若持久化） */
  @Column({ nullable: true })
  objectKey: string;

  @Column({ nullable: true })
  exportedBy: string;

  @CreateDateColumn()
  createdAt: Date;
}
