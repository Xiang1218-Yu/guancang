import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from '../database/entities/audit-log.entity';
import { User } from '../database/entities/user.entity';

export interface AuditEntry {
  entityType: string;
  entityId: string;
  action: string;
  summary?: string;
  detail?: Record<string, any>;
  actor: User;
}

// 审计服务：既可独立使用，也可传入事务 EntityManager 保证「业务决定 + 审计记录」同一事务落库
@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async record(entry: AuditEntry, manager?: EntityManager): Promise<AuditLog> {
    const log = new AuditLog();
    log.entityType = entry.entityType;
    log.entityId = entry.entityId;
    log.action = entry.action;
    log.summary = entry.summary || null;
    log.detail = entry.detail || null;
    log.actorId = entry.actor.id;
    log.actorRole = entry.actor.role;
    const repo = manager ? manager.getRepository(AuditLog) : this.auditRepo;
    return repo.save(log);
  }

  async list(filter: { entityType?: string; entityId?: string; limit?: number }): Promise<AuditLog[]> {
    const where: any = {};
    if (filter.entityType) where.entityType = filter.entityType;
    if (filter.entityId) where.entityId = filter.entityId;
    return this.auditRepo.find({
      where,
      relations: ['actor'],
      order: { createdAt: 'DESC' },
      take: filter.limit || 50,
    });
  }
}
