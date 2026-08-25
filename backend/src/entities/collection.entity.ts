import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { CollectionStatus } from '../common/enums';
import { InspectionImage } from './inspection-image.entity';
import { Assessment } from './assessment.entity';
import { RestorationPlan } from './restoration-plan.entity';
import { EnvironmentObservation } from './environment-observation.entity';

@Entity('collections')
export class Collection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** 藏品编号 */
  @Column({ unique: true })
  accessionNumber: string;

  @Column()
  name: string;

  /** 类别，如书画/陶瓷/青铜 */
  @Column({ nullable: true })
  category: string;

  /** 年代 */
  @Column({ nullable: true })
  era: string;

  /** 材质 */
  @Column({ nullable: true })
  material: string;

  /** 尺寸描述 */
  @Column({ nullable: true })
  dimensions: string;

  /** 存放位置 */
  @Column({ nullable: true })
  location: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: CollectionStatus, default: CollectionStatus.ARCHIVED })
  status: CollectionStatus;

  /** 建档人 */
  @Column({ nullable: true })
  createdBy: string;

  @OneToMany(() => InspectionImage, (img) => img.collection)
  images: InspectionImage[];

  @OneToMany(() => Assessment, (a) => a.collection)
  assessments: Assessment[];

  @OneToMany(() => RestorationPlan, (p) => p.collection)
  plans: RestorationPlan[];

  @OneToMany(() => EnvironmentObservation, (e) => e.collection)
  observations: EnvironmentObservation[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
