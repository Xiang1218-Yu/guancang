import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Collection } from './collection.entity';
import { Approval } from './approval.entity';
import { OperationLog } from './operation-log.entity';

export enum UserRole {
  RESTORER = 'restorer',
  COLLECTION_MANAGER = 'collection_manager',
  COMMITTEE_MEMBER = 'committee_member',
  ADMIN = 'admin',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  username: string;

  @Column()
  passwordHash: string;

  @Column()
  displayName: string;

  @Column({ type: 'enum', enum: UserRole, array: true, default: [UserRole.RESTORER] })
  roles: UserRole[];

  @Column({ nullable: true })
  department?: string;

  @Column({ nullable: true })
  email?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => Collection, (c) => c.manager)
  managedCollections: Collection[];

  @OneToMany(() => Approval, (a) => a.reviewer)
  approvals: Approval[];

  @OneToMany(() => OperationLog, (o) => o.operator)
  operationLogs: OperationLog[];
}
