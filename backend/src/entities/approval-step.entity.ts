import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ApprovalDecision, UserRole } from './enums';

/** 审批步骤（REGISTRAR=1 初审，COMMITTEE=2 终审） */
@Entity('approval_steps')
export class ApprovalStep {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  taskId: string;

  @Column({ type: 'int' })
  stepOrder: number;

  /** 该步骤需要的角色 */
  @Column({ type: 'varchar' })
  role: UserRole;

  @Column({ type: 'varchar', nullable: true })
  decision?: ApprovalDecision | null;

  @Column({ type: 'text', nullable: true })
  comment?: string | null;

  @Column({ type: 'uuid', nullable: true })
  decidedById?: string | null;

  @Column({ type: 'varchar', nullable: true })
  decidedByName?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt?: Date | null;
}
