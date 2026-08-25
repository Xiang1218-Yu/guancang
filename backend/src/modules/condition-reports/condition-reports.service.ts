import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConditionReport } from '../../entities/condition-report.entity';
import { Artifact } from '../../entities/artifact.entity';
import { ArtifactStatus } from '../../entities/enums';
import { CreateConditionReportDto } from './dto/condition-report.dto';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

@Injectable()
export class ConditionReportsService {
  constructor(
    @InjectRepository(ConditionReport)
    private readonly reports: Repository<ConditionReport>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  list(artifactId: string): Promise<ConditionReport[]> {
    return this.reports.find({ where: { artifactId }, order: { createdAt: 'DESC' } });
  }

  /**
   * 创建状况评估：报告落库 + 更新藏品状态 + 审计，同一事务
   */
  async create(artifactId: string, user: AuthUser, dto: CreateConditionReportDto): Promise<ConditionReport> {
    return this.dataSource.transaction(async (manager) => {
      const artifact = await manager.findOne(Artifact, { where: { id: artifactId } });
      if (!artifact) throw new NotFoundException('藏品不存在');

      const report = await manager.save(
        manager.create(ConditionReport, {
          artifactId,
          authorId: user.sub,
          authorName: user.displayName,
          conditionLevel: dto.conditionLevel,
          findings: dto.findings,
          recommendations: dto.recommendations,
          imageKeys: dto.imageKeys,
        }),
      );

      // 尚在库的藏品进入评估状态
      if (artifact.status === ArtifactStatus.IN_STORAGE) {
        artifact.status = ArtifactStatus.UNDER_ASSESSMENT;
        await manager.save(artifact);
      }

      await this.audit.record(manager, {
        entityType: 'ConditionReport',
        entityId: report.id,
        action: 'CONDITION_REPORT_CREATE',
        actor: user,
        detail: { artifactId, conditionLevel: dto.conditionLevel },
      });

      return report;
    });
  }
}
