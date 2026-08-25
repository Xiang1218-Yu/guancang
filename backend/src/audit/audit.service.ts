import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from '../entities';
import { AuthUser } from '../common/current-user.decorator';

export interface AuditInput {
  action: string;
  entityType?: string;
  entityId?: string;
  actor?: AuthUser | null;
  metadata?: Record<string, any>;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>,
  ) {}

  private build(input: AuditInput): Partial<AuditLog> {
    return {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      actorId: input.actor?.id,
      actorName: input.actor?.displayName,
      actorRole: input.actor?.role,
      metadata: input.metadata || {},
    };
  }

  /** 常规记录 */
  async record(input: AuditInput): Promise<AuditLog> {
    return this.repo.save(this.repo.create(this.build(input)));
  }

  /** 在事务的 EntityManager 中记录，保证与业务写入原子提交 */
  async recordWithManager(manager: EntityManager, input: AuditInput): Promise<AuditLog> {
    const entity = manager.create(AuditLog, this.build(input));
    return manager.save(entity);
  }

  async query(filter: { entityType?: string; entityId?: string; limit?: number }) {
    const qb = this.repo.createQueryBuilder('a').orderBy('a.createdAt', 'DESC');
    if (filter.entityType) qb.andWhere('a.entityType = :et', { et: filter.entityType });
    if (filter.entityId) qb.andWhere('a.entityId = :eid', { eid: filter.entityId });
    qb.limit(filter.limit || 100);
    return qb.getMany();
  }
}
