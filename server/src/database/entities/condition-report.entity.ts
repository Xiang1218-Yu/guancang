import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { User } from './user.entity';
import { ConditionGrade } from '../enums';

// 状况评估：修复前 / 阶段性 / 复查时的状况记录
@Entity('condition_reports')
export class ConditionReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  @Column({ type: 'date' })
  assessedDate: string;

  @Column({ type: 'varchar', length: 4 })
  grade: ConditionGrade;

  // 病害 / 现状描述
  @Column({ type: 'text' })
  conditionDetail: string;

  // 修复建议
  @Column({ type: 'text', nullable: true })
  recommendation: string;

  // 关联影像 id 列表
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  imageIds: string[];

  @Column('uuid')
  assessorId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assessorId' })
  assessor: User;

  @CreateDateColumn()
  createdAt: Date;
}
