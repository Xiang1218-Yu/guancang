import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Collection } from '../database/entities/collection.entity';
import { InspectionImage } from '../database/entities/inspection-image.entity';
import { ConditionReport } from '../database/entities/condition-report.entity';
import { User } from '../database/entities/user.entity';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../common/audit.service';
import { CreateCollectionDto, CreateConditionReportDto, UpdateCollectionDto } from './dto/collection.dto';

@Injectable()
export class CollectionsService {
  constructor(
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    @InjectRepository(InspectionImage)
    private readonly imageRepo: Repository<InspectionImage>,
    @InjectRepository(ConditionReport)
    private readonly reportRepo: Repository<ConditionReport>,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateCollectionDto, user: User): Promise<Collection> {
    const exists = await this.collectionRepo.findOne({ where: { accessionNo: dto.accessionNo } });
    if (exists) {
      throw new BadRequestException(`馆藏编号 ${dto.accessionNo} 已存在`);
    }
    const collection = this.collectionRepo.create(dto);
    const saved = await this.collectionRepo.save(collection);
    await this.audit.record({
      entityType: 'COLLECTION',
      entityId: saved.id,
      action: 'COLLECTION_CREATE',
      summary: `建立藏品档案：${saved.accessionNo} ${saved.name}`,
      detail: { accessionNo: saved.accessionNo, name: saved.name },
      actor: user,
    });
    return saved;
  }

  async update(id: string, dto: UpdateCollectionDto, user: User): Promise<Collection> {
    const collection = await this.collectionRepo.findOne({ where: { id } });
    if (!collection) throw new NotFoundException('藏品不存在');
    Object.assign(collection, dto);
    const saved = await this.collectionRepo.save(collection);
    await this.audit.record({
      entityType: 'COLLECTION',
      entityId: id,
      action: 'COLLECTION_UPDATE',
      summary: `更新藏品档案：${saved.name}`,
      actor: user,
    });
    return saved;
  }

  findAll() {
    return this.collectionRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string) {
    const collection = await this.collectionRepo.findOne({ where: { id } });
    if (!collection) throw new NotFoundException('藏品不存在');
    const images = await this.imageRepo.find({
      where: { collectionId: id },
      relations: ['uploadedBy'],
      order: { createdAt: 'DESC' },
    });
    const reports = await this.reportRepo.find({
      where: { collectionId: id },
      relations: ['assessor'],
      order: { assessedDate: 'DESC' },
    });
    return {
      ...collection,
      images: await this.withImageUrls(images),
      reports,
    };
  }

  async listImages(collectionId: string) {
    const images = await this.imageRepo.find({
      where: { collectionId },
      relations: ['uploadedBy'],
      order: { createdAt: 'DESC' },
    });
    return this.withImageUrls(images);
  }

  async uploadImage(
    collectionId: string,
    file: Express.Multer.File,
    body: { caption?: string; kind?: string },
    user: User,
  ) {
    const collection = await this.collectionRepo.findOne({ where: { id: collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');
    const key = await this.storage.upload(
      `collections/${collectionId}/images`,
      file.originalname,
      file.buffer,
      file.mimetype,
    );
    const image = this.imageRepo.create({
      collectionId,
      storageKey: key,
      filename: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      kind: body.kind || 'inspection',
      caption: body.caption || null,
      uploadedById: user.id,
    });
    const saved = await this.imageRepo.save(image);
    await this.audit.record({
      entityType: 'COLLECTION',
      entityId: collectionId,
      action: 'IMAGE_UPLOAD',
      summary: `上传检查影像：${file.originalname}`,
      detail: { imageId: saved.id, filename: file.originalname, kind: image.kind },
      actor: user,
    });
    const [withUrl] = await this.withImageUrls([saved]);
    return withUrl;
  }

  async listReports(collectionId: string) {
    return this.reportRepo.find({
      where: { collectionId },
      relations: ['assessor'],
      order: { assessedDate: 'DESC' },
    });
  }

  async createReport(collectionId: string, dto: CreateConditionReportDto, user: User) {
    const collection = await this.collectionRepo.findOne({ where: { id: collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');
    const report = this.reportRepo.create({
      collectionId,
      assessedDate: dto.assessedDate,
      grade: dto.grade as any,
      conditionDetail: dto.conditionDetail,
      recommendation: dto.recommendation || null,
      imageIds: dto.imageIds || [],
      assessorId: user.id,
    });
    const saved = await this.reportRepo.save(report);
    collection.conditionSummary = `等级 ${dto.grade}：${dto.conditionDetail.slice(0, 80)}`;
    await this.collectionRepo.save(collection);
    await this.audit.record({
      entityType: 'CONDITION_REPORT',
      entityId: saved.id,
      action: 'CONDITION_ASSESS',
      summary: `登记状况评估（等级 ${dto.grade}）`,
      detail: { collectionId, grade: dto.grade, assessedDate: dto.assessedDate },
      actor: user,
    });
    return this.reportRepo.findOne({ where: { id: saved.id }, relations: ['assessor'] });
  }

  private async withImageUrls(images: InspectionImage[]) {
    return Promise.all(
      images.map(async (img) => ({
        ...img,
        size: Number(img.size),
        url: await this.storage.getUrl(img.storageKey),
      })),
    );
  }
}
