import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ExportStatus } from './enums';

/** 证据导出记录 */
@Entity('evidence_exports')
export class EvidenceExport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  artifactId: string;

  @Column({ type: 'uuid', nullable: true })
  planId?: string;

  @Column({ type: 'uuid' })
  requestedById: string;

  @Column()
  requestedByName: string;

  @Column()
  objectKey: string;

  @Column({ type: 'varchar', default: ExportStatus.DONE })
  status: ExportStatus;

  @CreateDateColumn()
  createdAt: Date;
}
