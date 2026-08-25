import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Collection,
  CollectionImage,
  ConditionAssessment,
  User,
} from '../../entities';
import { CreateCollectionDto } from './dto/create-collection.dto';
import { UpdateCollectionDto } from './dto/update-collection.dto';
import { QueryCollectionDto } from './dto/query-collection.dto';
import { CreateImageDto } from './dto/create-image.dto';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class CollectionsService {
  constructor(
    @InjectRepository(Collection)
    private readonly collectionRepository: Repository<Collection>,
    @InjectRepository(CollectionImage)
    private readonly imageRepository: Repository<CollectionImage>,
    @InjectRepository(ConditionAssessment)
    private readonly assessmentRepository: Repository<ConditionAssessment>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly storageService: StorageService,
  ) {}

  async findAll(query: QueryCollectionDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const qb = this.collectionRepository
      .createQueryBuilder('collection')
      .leftJoinAndSelect('collection.manager', 'manager')
      .orderBy('collection.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (query.keyword) {
      const keyword = `%${query.keyword}%`;
      qb.andWhere(
        '(collection.accessionNumber ILIKE :keyword OR collection.title ILIKE :keyword OR collection.dynasty ILIKE :keyword OR collection.category ILIKE :keyword OR collection.material ILIKE :keyword)',
        { keyword },
      );
    }

    if (query.status) {
      qb.andWhere('collection.status = :status', { status: query.status });
    }

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
      relations: {
        images: true,
        assessments: { assessor: true },
        plans: true,
        manager: true,
      },
      order: {
        images: { createdAt: 'DESC' },
        assessments: { assessmentDate: 'DESC' },
      },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    if (collection.images) {
      collection.images = this.storageService.resignImages(collection.images);
    }

    return collection;
  }

  async create(dto: CreateCollectionDto) {
    if (dto.managerId) {
      const manager = await this.userRepository.findOne({
        where: { id: dto.managerId },
      });
      if (!manager) {
        throw new NotFoundException(`管理员 ${dto.managerId} 不存在`);
      }
    }

    const collection = this.collectionRepository.create(dto);
    return this.collectionRepository.save(collection);
  }

  async update(id: string, dto: UpdateCollectionDto) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    if (dto.managerId) {
      const manager = await this.userRepository.findOne({
        where: { id: dto.managerId },
      });
      if (!manager) {
        throw new NotFoundException(`管理员 ${dto.managerId} 不存在`);
      }
    }

    Object.assign(collection, dto);
    return this.collectionRepository.save(collection);
  }

  async remove(id: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    await this.collectionRepository.remove(collection);
    return { deleted: true, id };
  }

  async addImage(id: string, dto: CreateImageDto) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    const image = this.imageRepository.create({
      ...dto,
      collectionId: id,
    });

    return this.imageRepository.save(image);
  }

  async findImages(id: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    const images = await this.imageRepository.find({
      where: { collectionId: id },
      order: { createdAt: 'DESC' },
    });

    return this.storageService.resignImages(images);
  }

  async removeImage(imageId: string) {
    const image = await this.imageRepository.findOne({
      where: { id: imageId },
    });

    if (!image) {
      throw new NotFoundException(`影像 ${imageId} 不存在`);
    }

    if (image.storageKey) {
      try {
        await this.storageService.deleteFile(image.storageKey);
      } catch {
        // 文件删除失败不阻塞数据库记录删除
      }
    }

    await this.imageRepository.remove(image);
    return { deleted: true, id: imageId };
  }

  async createAssessment(
    id: string,
    dto: CreateAssessmentDto,
    assessorId: string,
  ) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    const assessor = await this.userRepository.findOne({
      where: { id: assessorId },
    });

    if (!assessor) {
      throw new NotFoundException(`评估人 ${assessorId} 不存在`);
    }

    const assessment = this.assessmentRepository.create({
      ...dto,
      collectionId: id,
      assessorId,
    });

    if (dto.assessmentDate) {
      assessment.assessmentDate = new Date(dto.assessmentDate);
    }

    return this.assessmentRepository.save(assessment);
  }

  async findAssessments(id: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    return this.assessmentRepository.find({
      where: { collectionId: id },
      relations: { assessor: true },
      order: { assessmentDate: 'DESC' },
    });
  }

  async getTimeline(id: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id },
      relations: {
        images: true,
        plans: { operationLogs: { operator: true } },
        environmentObservations: { observer: true },
      },
    });

    if (!collection) {
      throw new NotFoundException(`藏品 ${id} 不存在`);
    }

    const assessments = await this.assessmentRepository.find({
      where: { collectionId: id },
      relations: { assessor: true },
      order: { assessmentDate: 'DESC' },
    });

    if (collection.images) {
      collection.images = this.storageService.resignImages(collection.images);
    }

    const operationLogs = (collection.plans ?? []).flatMap(
      (plan) => plan.operationLogs ?? [],
    );

    const environmentObservations = collection.environmentObservations ?? [];
    const images = collection.images ?? [];

    const timeline = [
      ...assessments.map((a) => ({
        type: 'assessment',
        date: a.assessmentDate,
        data: a,
      })),
      ...operationLogs.map((o) => ({
        type: 'operation_log',
        date: o.operatedAt,
        data: o,
      })),
      ...environmentObservations.map((e) => ({
        type: 'environment_observation',
        date: e.observedAt,
        data: e,
      })),
      ...images.map((img) => ({
        type: 'image',
        date: img.createdAt,
        data: img,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return timeline;
  }
}
