import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** 修复材料批次 */
@Entity('material_batches')
export class MaterialBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  materialType: string;

  /** 批次号，唯一 */
  @Column({ unique: true })
  batchNo: string;

  @Column({ nullable: true })
  supplier?: string;

  @Column({ type: 'date', nullable: true })
  producedAt?: string;

  @Column({ type: 'date', nullable: true })
  expiresAt?: string;

  @Column({ type: 'text', nullable: true })
  note?: string;

  @Column({ type: 'uuid' })
  registeredById: string;

  @Column()
  registeredByName: string;

  @CreateDateColumn()
  createdAt: Date;
}
