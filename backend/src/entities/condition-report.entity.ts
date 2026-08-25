import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ConditionLevel } from './enums';

/** 藏品状况评估报告 */
@Entity('condition_reports')
export class ConditionReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  artifactId: string;

  @Column({ type: 'uuid' })
  authorId: string;

  @Column()
  authorName: string;

  @Column({ type: 'varchar' })
  conditionLevel: ConditionLevel;

  @Column({ type: 'text' })
  findings: string;

  @Column({ type: 'text', nullable: true })
  recommendations?: string;

  /** 关联影像 objectKey 列表（逗号分隔存储） */
  @Column({ type: 'simple-array', nullable: true })
  imageKeys?: string[];

  @CreateDateColumn()
  createdAt: Date;
}
