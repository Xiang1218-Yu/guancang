import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ApprovalDecision, UserRole } from '../common/enums';
import { ApprovalRequest } from './approval-request.entity';

/** 审批流程中的一个角色审批步骤 */
@Entity('approval_steps')
export class ApprovalStep {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  requestId: string;

  @ManyToOne(() => ApprovalRequest, (r) => r.steps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request: ApprovalRequest;

  @Column({ type: 'int' })
  sequence: number;

  /** 该步骤所需的审批角色 */
  @Column({ type: 'enum', enum: UserRole })
  approverRole: UserRole;

  @Column({ type: 'enum', enum: ApprovalDecision, default: ApprovalDecision.PENDING })
  decision: ApprovalDecision;

  @Column({ nullable: true })
  decidedBy: string;

  @Column({ type: 'text', nullable: true })
  comment: string;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date;
}
