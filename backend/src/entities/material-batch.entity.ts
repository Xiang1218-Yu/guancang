import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

/** 材料批次：登记修复所用材料的批次信息，供追溯 */
@Entity('material_batches')
export class MaterialBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** 批次号 */
  @Column({ unique: true })
  batchNumber: string;

  @Column()
  name: string;

  /** 材料类别，如粘合剂/填料/颜料 */
  @Column({ nullable: true })
  category: string;

  /** 供应商 */
  @Column({ nullable: true })
  supplier: string;

  /** 规格/成分 */
  @Column({ type: 'text', nullable: true })
  specification: string;

  /** 生产日期 */
  @Column({ type: 'date', nullable: true })
  productionDate: string;

  /** 有效期 */
  @Column({ type: 'date', nullable: true })
  expiryDate: string;

  /** 库存数量 */
  @Column({ type: 'float', default: 0 })
  quantity: number;

  @Column({ nullable: true })
  unit: string;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({ nullable: true })
  registeredBy: string;

  @CreateDateColumn()
  createdAt: Date;
}
