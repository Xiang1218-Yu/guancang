import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ImageKind } from '../common/enums';
import { Collection } from './collection.entity';

@Entity('inspection_images')
export class InspectionImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  collectionId: string;

  @ManyToOne(() => Collection, (c) => c.images, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection: Collection;

  /** 对象存储中的 key */
  @Column()
  objectKey: string;

  @Column()
  fileName: string;

  @Column({ nullable: true })
  contentType: string;

  @Column({ type: 'bigint', default: 0 })
  size: number;

  @Column({ type: 'enum', enum: ImageKind, default: ImageKind.BEFORE })
  kind: ImageKind;

  @Column({ type: 'text', nullable: true })
  caption: string;

  /** 关联的修复阶段（可选），用于证据链 */
  @Column({ nullable: true })
  phaseId: string;

  @Column({ nullable: true })
  uploadedBy: string;

  @CreateDateColumn()
  createdAt: Date;
}
