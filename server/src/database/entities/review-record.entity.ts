import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { PlanVersion } from './plan-version.entity';
import { User } from './user.entity';

// 复查记录：修复完成后回溯——关联当时的计划、审批结论与环境观测，确认是否出现新损伤
@Entity('review_records')
export class ReviewRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  // 复查针对哪一版已批准计划
  @Column('uuid')
  planId: string;

  @ManyToOne(() => RestorationPlan)
  @JoinColumn({ name: 'planId' })
  plan: RestorationPlan;

  // 复查所依据的不可变计划版本（批准时固化的快照）
  @Column('uuid', { nullable: true })
  planVersionId: string;

  @ManyToOne(() => PlanVersion)
  @JoinColumn({ name: 'planVersionId' })
  planVersion: PlanVersion;

  @Column({ type: 'date' })
  reviewDate: string;

  // 修复后是否出现新损伤
  @Column({ type: 'boolean', default: false })
  newDamageFound: boolean;

  @Column({ type: 'text', nullable: true })
  damageDescription: string;

  // 复查结论
  @Column({ type: 'text' })
  conclusion: string;

  // 关联的环境观测记录 id（证据链）
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  linkedEnvironmentIds: string[];

  // 关联的审批记录 id（证据链）
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  linkedApprovalIds: string[];

  @Column('uuid')
  reviewerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'reviewerId' })
  reviewer: User;

  @CreateDateColumn()
  createdAt: Date;
}
