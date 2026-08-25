import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { UserRole } from './enums';

/** 审计记录（关键操作留痕） */
@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  entityType: string;

  @Column()
  entityId: string;

  @Column()
  action: string;

  @Column({ type: 'uuid' })
  actorId: string;

  @Column()
  actorName: string;

  @Column({ type: 'varchar' })
  actorRole: UserRole;

  @Column({ type: 'jsonb', nullable: true })
  detail?: Record<string, unknown> | null;

  @CreateDateColumn()
  createdAt: Date;
}
