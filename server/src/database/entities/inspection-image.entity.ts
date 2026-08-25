import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Collection } from './collection.entity';
import { User } from './user.entity';

// 检查影像：修复各阶段上传的照片 / 扫描件，存于 S3 兼容对象存储
@Entity('inspection_images')
export class InspectionImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  collectionId: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  // 对象存储 key
  @Column({ length: 512 })
  storageKey: string;

  @Column({ length: 255 })
  filename: string;

  @Column({ length: 128, nullable: true })
  mimeType: string;

  @Column({ type: 'bigint', default: 0 })
  size: number;

  // 影像类型：初查 / 状况评估 / 修复中 / 复查
  @Column({ length: 32, default: 'inspection' })
  kind: string;

  @Column({ length: 500, nullable: true })
  caption: string;

  @Column('uuid')
  uploadedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'uploadedById' })
  uploadedBy: User;

  @CreateDateColumn()
  createdAt: Date;
}
