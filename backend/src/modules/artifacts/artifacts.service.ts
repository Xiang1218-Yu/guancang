import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { memoryStorage } from 'multer';
import { randomUUID } from 'crypto';
import { Artifact } from '../../entities/artifact.entity';
import { InspectionImage } from '../../entities/inspection-image.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { ArtifactStatus, ImageKind } from '../../entities/enums';
import { CreateArtifactDto, UpdateArtifactDto } from './dto/artifact.dto';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/auth-user';

/** multer 配置：内存存储 + 20MB 上限，供控制器复用 */
export const artifactImageUploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
};

@Injectable()
export class ArtifactsService {
  constructor(
    @InjectRepository(Artifact)
    private readonly artifacts: Repository<Artifact>,
    @InjectRepository(InspectionImage)
    private readonly images: Repository<InspectionImage>,
    @InjectRepository(ConditionReport)
    private readonly reports: Repository<ConditionReport>,
    @InjectRepository(RestorationPlan)
    private readonly plans: Repository<RestorationPlan>,
    private readonly storage: StorageService,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  /** 藏品分页列表 */
  async list(query: { keyword?: string; status?: string; page?: string; pageSize?: string }) {
    const page = Math.max(parseInt(query.page ?? '', 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(query.pageSize ?? '', 10) || 20, 1), 100);
    const qb = this.artifacts.createQueryBuilder('a');
    if (query.keyword) {
      qb.andWhere('(a.name ILIKE :kw OR a."accessionNo" ILIKE :kw)', { kw: `%${query.keyword}%` });
    }
    if (query.status) {
      qb.andWhere('a.status = :status', { status: query.status });
    }
    qb.orderBy('a."createdAt"', 'DESC').skip((page - 1) * pageSize).take(pageSize);
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  /** 新建藏品：档案落库 + 审计，同一事务 */
  async create(user: AuthUser, dto: CreateArtifactDto): Promise<Artifact> {
    const exists = await this.artifacts.findOne({ where: { accessionNo: dto.accessionNo } });
    if (exists) throw new BadRequestException('藏品编号已存在');
    return this.dataSource.transaction(async (manager) => {
      const artifact = await manager.save(
        manager.create(Artifact, { ...dto, status: ArtifactStatus.IN_STORAGE }),
      );
      await this.audit.record(manager, {
        entityType: 'Artifact',
        entityId: artifact.id,
        action: 'ARTIFACT_CREATE',
        actor: user,
        detail: { accessionNo: artifact.accessionNo, name: artifact.name },
      });
      return artifact;
    });
  }

  /** 藏品详情：基础信息 + 最新评估 + 影像 + 计划摘要 */
  async detail(id: string) {
    const artifact = await this.artifacts.findOne({ where: { id } });
    if (!artifact) throw new NotFoundException('藏品不存在');
    const latestConditionReport = await this.reports.findOne({
      where: { artifactId: id },
      order: { createdAt: 'DESC' },
    });
    const images = await this.images.find({ where: { artifactId: id }, order: { createdAt: 'DESC' } });
    const plans = await this.plans.find({
      where: { artifactId: id },
      order: { version: 'DESC' },
      select: ['id', 'version', 'title', 'status', 'createdByName', 'createdAt'],
    });
    return { ...artifact, latestConditionReport, images, plans };
  }

  /** 更新藏品档案：保存 + 审计（记录变更字段），同一事务 */
  async update(user: AuthUser, id: string, dto: UpdateArtifactDto): Promise<Artifact> {
    const artifact = await this.artifacts.findOne({ where: { id } });
    if (!artifact) throw new NotFoundException('藏品不存在');
    if (dto.accessionNo && dto.accessionNo !== artifact.accessionNo) {
      const dup = await this.artifacts.findOne({ where: { accessionNo: dto.accessionNo } });
      if (dup) throw new BadRequestException('藏品编号已存在');
    }
    return this.dataSource.transaction(async (manager) => {
      Object.assign(artifact, dto);
      const saved = await manager.save(artifact);
      await this.audit.record(manager, {
        entityType: 'Artifact',
        entityId: id,
        action: 'ARTIFACT_UPDATE',
        actor: user,
        detail: { changedFields: Object.keys(dto), accessionNo: saved.accessionNo },
      });
      return saved;
    });
  }

  listImages(artifactId: string): Promise<InspectionImage[]> {
    return this.images.find({ where: { artifactId }, order: { createdAt: 'DESC' } });
  }

  /** 上传检查影像到 S3 并落库 */
  async addImage(
    artifactId: string,
    user: AuthUser,
    file: Express.Multer.File | undefined,
    kind?: ImageKind,
    note?: string,
  ): Promise<InspectionImage> {
    const artifact = await this.artifacts.findOne({ where: { id: artifactId } });
    if (!artifact) throw new NotFoundException('藏品不存在');
    if (!file) throw new BadRequestException('请选择要上传的文件');
    const objectKey = `artifacts/${artifactId}/${randomUUID()}-${file.originalname}`;
    await this.storage.putObject(objectKey, file.buffer, file.mimetype);
    // 影像记录 + 审计，同一事务（S3 对象已先行上传，事务只覆盖数据库写入）
    return this.dataSource.transaction(async (manager) => {
      const image = await manager.save(
        manager.create(InspectionImage, {
          artifactId,
          objectKey,
          kind: kind ?? ImageKind.INSPECTION,
          note,
          uploadedById: user.sub,
          uploadedByName: user.displayName,
        }),
      );
      await this.audit.record(manager, {
        entityType: 'Artifact',
        entityId: artifactId,
        action: 'IMAGE_UPLOAD',
        actor: user,
        detail: { imageId: image.id, objectKey, kind: image.kind, note: note ?? null },
      });
      return image;
    });
  }
}
