import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { Artifact } from '../../entities/artifact.entity';
import { CreateEnvironmentReadingDto } from './dto/environment-reading.dto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

@Injectable()
export class EnvironmentService {
  constructor(
    @InjectRepository(EnvironmentReading)
    private readonly readings: Repository<EnvironmentReading>,
    @InjectRepository(Artifact)
    private readonly artifacts: Repository<Artifact>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  /** 环境观测列表，支持藏品/位置/时间范围过滤 */
  async list(filters: { artifactId?: string; location?: string; from?: string; to?: string; limit?: string }) {
    const limit = Math.min(Math.max(parseInt(filters.limit ?? '', 10) || 200, 1), 1000);
    const qb = this.readings.createQueryBuilder('e');
    if (filters.artifactId) qb.andWhere('e."artifactId" = :artifactId', { artifactId: filters.artifactId });
    if (filters.location) qb.andWhere('e.location = :location', { location: filters.location });
    if (filters.from) qb.andWhere('e."observedAt" >= :from', { from: filters.from });
    if (filters.to) qb.andWhere('e."observedAt" <= :to', { to: filters.to });
    qb.orderBy('e."observedAt"', 'DESC').limit(limit);
    const rows = await qb.getMany();
    // 补充关联藏品名称，便于列表展示
    const artifactIds = [...new Set(rows.map((r) => r.artifactId).filter((v): v is string => !!v))];
    if (!artifactIds.length) return rows;
    const artifacts = await this.artifacts.find({ where: { id: In(artifactIds) } });
    const nameMap = new Map(artifacts.map((a) => [a.id, a.name]));
    return rows.map((r) => ({
      ...r,
      artifactName: r.artifactId ? (nameMap.get(r.artifactId) ?? null) : null,
    }));
  }

  /** 记录一条环境观测（观测人取当前登录用户）：落库 + 审计，同一事务 */
  async create(user: AuthUser, dto: CreateEnvironmentReadingDto): Promise<EnvironmentReading> {
    if (dto.artifactId) {
      const artifact = await this.artifacts.findOne({ where: { id: dto.artifactId } });
      if (!artifact) throw new BadRequestException('藏品不存在');
    }
    return this.dataSource.transaction(async (manager) => {
      const reading = await manager.save(
        manager.create(EnvironmentReading, {
          ...dto,
          observedById: user.sub,
          observedByName: user.displayName,
        }),
      );
      await this.audit.record(manager, {
        entityType: 'EnvironmentReading',
        entityId: reading.id,
        action: 'ENV_READING_CREATE',
        actor: user,
        detail: {
          location: reading.location,
          artifactId: reading.artifactId ?? null,
          temperature: reading.temperature ?? null,
          humidity: reading.humidity ?? null,
          lightLux: reading.lightLux ?? null,
        },
      });
      return reading;
    });
  }

  /** 去重后的观测位置列表 */
  async locations(): Promise<string[]> {
    const rows = await this.readings
      .createQueryBuilder('e')
      .select('DISTINCT e.location', 'location')
      .orderBy('location', 'ASC')
      .getRawMany<{ location: string }>();
    return rows.map((r) => r.location);
  }
}
