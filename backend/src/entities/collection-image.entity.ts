import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Collection } from './collection.entity';

export enum ImageType {
  OVERVIEW = 'overview',
  DAMAGE = 'damage',
  DETAIL = 'detail',
  XRAY = 'xray',
  UV = 'uv',
  INFRARED = 'infrared',
  DURING_RESTORATION = 'during_restoration',
  AFTER_RESTORATION = 'after_restoration',
  OTHER = 'other',
}

@Entity('collection_images')
export class CollectionImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  filename: string;

  @Column()
  originalName: string;

  @Column({ nullable: true })
  mimeType?: string;

  @Column({ type: 'bigint', default: 0 })
  size: number;

  @Column({ type: 'enum', enum: ImageType, default: ImageType.OTHER })
  imageType: ImageType;

  @Column({ nullable: true, type: 'text' })
  caption?: string;

  @Column({ nullable: true })
  storageKey?: string;

  @Column({ nullable: true })
  url?: string;

  @ManyToOne(() => Collection, (c) => c.images, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collectionId' })
  collection?: Collection;

  @Column()
  collectionId: string;

  @CreateDateColumn()
  createdAt: Date;
}
