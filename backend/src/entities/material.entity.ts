import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { MaterialUsage } from './material-usage.entity';

@Entity('materials')
export class Material {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  category?: string;

  @Column({ nullable: true })
  manufacturer?: string;

  @Column({ nullable: true })
  supplier?: string;

  @Column({ nullable: true })
  batchNumber?: string;

  @Column({ nullable: true })
  lotNumber?: string;

  @Column({ type: 'date', nullable: true })
  productionDate?: Date;

  @Column({ type: 'date', nullable: true })
  expiryDate?: Date;

  @Column({ nullable: true })
  safetyDataSheetUrl?: string;

  @Column({ type: 'text', nullable: true })
  composition?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'int', default: 0 })
  currentStock: number;

  @Column({ nullable: true })
  unit?: string;

  @Column({ nullable: true })
  storageLocation?: string;

  @OneToMany(() => MaterialUsage, (u) => u.material)
  usages: MaterialUsage[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
