import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ApprovalTaskStatus } from './enums';

/** 审批任务（一次计划提交对应一条任务） */
@Entity('approval_tasks')
export class ApprovalTask {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  planId: string;

  @Column({ type: 'uuid' })
  submittedById: string;

  @Column()
  submittedByName: string;

  @Column({ type: 'varchar', default: ApprovalTaskStatus.PENDING })
  status: ApprovalTaskStatus;

  /** 当前待处理步骤序号（1=REGISTRAR 初审，2=COMMITTEE 终审） */
  @Column({ type: 'int', default: 1 })
  currentStep: number;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt?: Date;
}
