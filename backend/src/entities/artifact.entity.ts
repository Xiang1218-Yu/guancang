import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ArtifactStatus } from './enums';

/** 藏品 */
@Entity('artifacts')
export class Artifact {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** 藏品编号，唯一 */
  @Column({ unique: true })
  accessionNo: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  category?: string;

  /** 年代 */
  @Column({ nullable: true })
  period?: string;

  /** 材质 */
  @Column({ nullable: true })
  material?: string;

  /** 库房位置 */
  @Column({ nullable: true })
  location?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'varchar', default: ArtifactStatus.IN_STORAGE })
  status: ArtifactStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
