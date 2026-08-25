import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Approval } from './approval.entity';
import { User } from './user.entity';
import { StepStatus, UserRole } from '../enums';

// 审批节点：按 sequence 依次流转（藏品管理员 -> 学术委员会）
@Entity('approval_steps')
export class ApprovalStep {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  approvalId: string;

  @ManyToOne(() => Approval, (approval) => approval.steps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'approvalId' })
  approval: Approval;

  @Column({ type: 'int' })
  sequence: number;

  // 该节点由哪个角色审批
  @Column({ type: 'varchar', length: 20 })
  role: UserRole;

  @Column({ type: 'varchar', length: 20, default: StepStatus.PENDING })
  status: StepStatus;

  @Column('uuid', { nullable: true })
  decidedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'decidedById' })
  decidedBy: User;

  @Column({ type: 'text', nullable: true })
  comment: string;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date;
}
