import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** 修复计划用料（关联材料批次） */
@Entity('plan_materials')
export class PlanMaterial {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  planId: string;

  /** 可选关联到具体阶段 */
  @Column({ type: 'uuid', nullable: true })
  stageId?: string;

  @Column({ type: 'uuid' })
  materialBatchId: string;

  /** pg numeric 读取为字符串，这里按 number 声明即可透传 */
  @Column('numeric')
  quantity: number;

  @Column()
  unit: string;

  @CreateDateColumn()
  createdAt: Date;
}
