import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from './user.entity';
import { UserRole } from '../enums';

// 审计记录：谁、在什么角色下、对哪个对象、做了什么。审批决定与此表在同一事务内落库。
@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // 业务对象类型：PLAN / APPROVAL / COLLECTION / MATERIAL / ENVIRONMENT / REVIEW / EXPORT ...
  @Column({ length: 40 })
  entityType: string;

  @Column('uuid')
  entityId: string;

  // 动作：PLAN_SUBMIT / APPROVAL_APPROVE / APPROVAL_REJECT / MATERIAL_REGISTER ...
  @Column({ length: 64 })
  action: string;

  @Column({ type: 'text', nullable: true })
  summary: string;

  @Column({ type: 'jsonb', nullable: true })
  detail: Record<string, any>;

  @Column('uuid')
  actorId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'actorId' })
  actor: User;

  @Column({ type: 'varchar', length: 20 })
  actorRole: UserRole;

  @CreateDateColumn()
  createdAt: Date;
}
