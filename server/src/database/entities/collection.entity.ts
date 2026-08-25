import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('collections')
export class Collection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // 藏品总登记号 / 馆藏编号
  @Index({ unique: true })
  @Column({ length: 64 })
  accessionNo: string;

  @Column({ length: 200 })
  name: string;

  // 类别：书画 / 陶瓷 / 金属器 / 纺织品 / 漆器 等
  @Column({ length: 64, default: '其他' })
  category: string;

  // 年代，如「明·宣德」
  @Column({ length: 128, nullable: true })
  period: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ length: 128, nullable: true })
  dimensions: string;

  @Column({ length: 128, nullable: true })
  location: string;

  // 当前状况摘要（冗余，便于列表展示）
  @Column({ length: 255, nullable: true })
  conditionSummary: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
