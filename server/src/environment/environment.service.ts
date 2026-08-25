import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { Collection } from '../database/entities/collection.entity';
import { User } from '../database/entities/user.entity';
import { AuditService } from '../common/audit.service';
import { CreateObservationDto } from './dto/environment.dto';

@Injectable()
export class EnvironmentService {
  constructor(
    @InjectRepository(EnvironmentObservation)
    private readonly obsRepo: Repository<EnvironmentObservation>,
    @InjectRepository(Collection)
    private readonly collectionRepo: Repository<Collection>,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateObservationDto, user: User) {
    const collection = await this.collectionRepo.findOne({ where: { id: dto.collectionId } });
    if (!collection) throw new NotFoundException('藏品不存在');
    const obs = this.obsRepo.create({
      collectionId: dto.collectionId,
      observedAt: new Date(dto.observedAt),
      temperature: dto.temperature,
      humidity: dto.humidity,
      lightLevel: dto.lightLevel ?? null,
      notes: dto.notes || null,
      observerId: user.id,
    });
    const saved = await this.obsRepo.save(obs);
    await this.audit.record({
      entityType: 'ENVIRONMENT',
      entityId: saved.id,
      action: 'ENV_OBSERVE',
      summary: `登记环境观测：${dto.temperature}℃ / ${dto.humidity}%RH`,
      detail: { collectionId: dto.collectionId, temperature: dto.temperature, humidity: dto.humidity },
      actor: user,
    });
    return this.obsRepo.findOne({ where: { id: saved.id }, relations: ['observer'] });
  }

  async findAll(collectionId?: string) {
    const where: any = {};
    if (collectionId) where.collectionId = collectionId;
    const list = await this.obsRepo.find({
      where,
      relations: ['observer', 'collection'],
      order: { observedAt: 'ASC' },
    });
    return list.map((o) => ({
      ...o,
      temperature: Number(o.temperature),
      humidity: Number(o.humidity),
      lightLevel: o.lightLevel != null ? Number(o.lightLevel) : null,
    }));
  }
}
