import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Collection,
  InspectionImage,
  Assessment,
} from '../entities';
import {
  CreateCollectionDto,
  UpdateCollectionDto,
  ImageMetaDto,
  CreateAssessmentDto,
} from './dto';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, CollectionStatus, ImageKind } from '../common/enums';
import { AuthUser } from '../common/current-user.decorator';

@Injectable()
export class CollectionsService {
  constructor(
    @InjectRepository(Collection) private readonly collections: Repository<Collection>,
    @InjectRepository(InspectionImage) private readonly images: Repository<InspectionImage>,
    @InjectRepository(Assessment) private readonly assessments: Repository<Assessment>,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateCollectionDto, actor: AuthUser) {
    const entity = this.collections.create({ ...dto, createdBy: actor?.displayName });
    const saved = await this.collections.save(entity);
    await this.audit.record({
      action: AuditAction.COLLECTION_CREATE,
      entityType: 'collection',
      entityId: saved.id,
      actor,
      metadata: { accessionNumber: saved.accessionNumber, name: saved.name },
    });
    return saved;
  }

  async findAll() {
    return this.collections.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string) {
    const c = await this.collections.findOne({ where: { id } });
    if (!c) throw new NotFoundException('藏品不存在');
    return c;
  }

  async update(id: string, dto: UpdateCollectionDto, actor: AuthUser) {
    const c = await this.findOne(id);
    Object.assign(c, dto);
    const saved = await this.collections.save(c);
    await this.audit.record({
      action: AuditAction.COLLECTION_UPDATE,
      entityType: 'collection',
      entityId: id,
      actor,
      metadata: { changes: dto },
    });
    return saved;
  }

  // ---- 检查影像 ----
  async addImage(
    collectionId: string,
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
    meta: ImageMetaDto,
    actor: AuthUser,
  ) {
    await this.findOne(collectionId);
    const key = this.storage.buildKey(`collections/${collectionId}`, file.originalname);
    const stored = await this.storage.put(key, file.buffer, file.mimetype);
    const img = this.images.create({
      collectionId,
      objectKey: stored.objectKey,
      fileName: file.originalname,
      contentType: file.mimetype,
      size: stored.size,
      kind: meta.kind || ImageKind.BEFORE,
      caption: meta.caption,
      phaseId: meta.phaseId,
      uploadedBy: actor?.displayName,
    });
    const saved = await this.images.save(img);
    await this.audit.record({
      action: AuditAction.IMAGE_UPLOAD,
      entityType: 'collection',
      entityId: collectionId,
      actor,
      metadata: { imageId: saved.id, kind: saved.kind, fileName: saved.fileName },
    });
    return this.decorateImage(saved);
  }

  async listImages(collectionId: string) {
    const imgs = await this.images.find({
      where: { collectionId },
      order: { createdAt: 'ASC' },
    });
    return Promise.all(imgs.map((i) => this.decorateImage(i)));
  }

  private async decorateImage(img: InspectionImage) {
    return { ...img, url: await this.storage.getUrl(img.objectKey) };
  }

  // ---- 状况评估 ----
  async createAssessment(collectionId: string, dto: CreateAssessmentDto, actor: AuthUser) {
    const c = await this.findOne(collectionId);
    const a = this.assessments.create({
      collectionId,
      title: dto.title,
      summary: dto.summary,
      conditions: dto.conditions || [],
      riskLevel: dto.riskLevel || 'medium',
      imageIds: dto.imageIds || [],
      assessedBy: actor?.displayName,
    });
    const saved = await this.assessments.save(a);
    // 建档后进入评估阶段
    if (c.status === CollectionStatus.ARCHIVED) {
      c.status = CollectionStatus.ASSESSING;
      await this.collections.save(c);
    }
    await this.audit.record({
      action: AuditAction.ASSESSMENT_CREATE,
      entityType: 'collection',
      entityId: collectionId,
      actor,
      metadata: { assessmentId: saved.id, riskLevel: saved.riskLevel },
    });
    return saved;
  }

  async listAssessments(collectionId: string) {
    return this.assessments.find({
      where: { collectionId },
      order: { createdAt: 'DESC' },
    });
  }
}
