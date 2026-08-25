import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ImageKind } from './enums';

/** 藏品检查影像（存 S3 objectKey） */
@Entity('inspection_images')
export class InspectionImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  artifactId: string;

  @Column()
  objectKey: string;

  @Column({ type: 'varchar', default: ImageKind.INSPECTION })
  kind: ImageKind;

  @Column({ type: 'text', nullable: true })
  note?: string;

  @Column({ type: 'uuid' })
  uploadedById: string;

  @Column()
  uploadedByName: string;

  @CreateDateColumn()
  createdAt: Date;
}
