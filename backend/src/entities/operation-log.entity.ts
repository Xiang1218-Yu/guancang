import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** 修复操作日志 */
@Entity('operation_logs')
export class OperationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  planId: string;

  @Column({ type: 'uuid', nullable: true })
  stageId?: string;

  @Column({ type: 'uuid' })
  operatorId: string;

  @Column()
  operatorName: string;

  @Column()
  action: string;

  @Column({ type: 'text', nullable: true })
  detail?: string;

  /** 操作过程影像 objectKey 列表 */
  @Column({ type: 'simple-array', nullable: true })
  imageKeys?: string[];

  @CreateDateColumn()
  createdAt: Date;
}
