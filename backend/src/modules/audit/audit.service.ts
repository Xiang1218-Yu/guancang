import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { AuditLog } from '../../entities/audit-log.entity';
import { AuthUser } from '../../common/auth-user';

/** 审计记录服务 */
@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  /**
   * 在事务内写入审计记录
   * @param manager 事务 EntityManager
   */
  async record(
    manager: EntityManager,
    entry: {
      entityType: string;
      entityId: string;
      action: string;
      actor: AuthUser;
      detail?: Record<string, unknown> | null;
    },
  ): Promise<AuditLog> {
    const repo = manager.getRepository(AuditLog);
    return repo.save(
      repo.create({
        entityType: entry.entityType,
        entityId: entry.entityId,
        action: entry.action,
        actorId: entry.actor.sub,
        actorName: entry.actor.displayName,
        actorRole: entry.actor.role,
        detail: entry.detail ?? null,
      }),
    );
  }

  /** 按实体 id 集合查询（用于证据导出聚合） */
  async findByEntityIds(ids: string[]): Promise<AuditLog[]> {
    if (ids.length === 0) return [];
    return this.repo.find({ where: { entityId: In(ids) }, order: { createdAt: 'ASC' } });
  }

  /** 审计列表查询 */
  async list(filters: { entityType?: string; entityId?: string; limit?: number }): Promise<AuditLog[]> {
    const qb = this.repo.createQueryBuilder('a');
    if (filters.entityType) qb.andWhere('a."entityType" = :entityType', { entityType: filters.entityType });
    if (filters.entityId) qb.andWhere('a."entityId" = :entityId', { entityId: filters.entityId });
    qb.orderBy('a."createdAt"', 'DESC').limit(filters.limit ?? 100);
    return qb.getMany();
  }
}
