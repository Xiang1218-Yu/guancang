import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EnvironmentObservation, Collection, User } from '../../entities';

export interface CreateEnvironmentObservationInput {
  temperature?: number;
  humidity?: number;
  luxLevel?: number;
  uvLevel?: number;
  airQuality?: number;
  notes?: string;
  readings?: Record<string, unknown>;
  observationLocation?: string;
  collectionId: string;
}

export interface QueryEnvironmentObservationInput {
  page?: number;
  limit?: number;
  collectionId?: string;
  startDate?: string;
  endDate?: string;
  observationLocation?: string;
}

@Injectable()
export class EnvironmentService {
  constructor(
    @InjectRepository(EnvironmentObservation)
    private readonly observationRepository: Repository<EnvironmentObservation>,
    @InjectRepository(Collection)
    private readonly collectionRepository: Repository<Collection>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findAll(query: QueryEnvironmentObservationInput) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const qb = this.observationRepository
      .createQueryBuilder('observation')
      .leftJoinAndSelect('observation.observer', 'observer')
      .leftJoinAndSelect('observation.collection', 'collection')
      .orderBy('observation.observedAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (query.collectionId) {
      qb.andWhere('observation.collectionId = :collectionId', {
        collectionId: query.collectionId,
      });
    }

    if (query.observationLocation) {
      qb.andWhere('observation.observationLocation = :location', {
        location: query.observationLocation,
      });
    }

    if (query.startDate) {
      qb.andWhere('observation.observedAt >= :startDate', {
        startDate: query.startDate,
      });
    }

    if (query.endDate) {
      qb.andWhere('observation.observedAt <= :endDate', {
        endDate: query.endDate,
      });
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
    const observation = await this.observationRepository.findOne({
      where: { id },
      relations: {
        observer: true,
        collection: true,
      },
    });

    if (!observation) {
      throw new NotFoundException(`环境观测记录 ${id} 不存在`);
    }

    return observation;
  }

  async create(dto: CreateEnvironmentObservationInput, observerId: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id: dto.collectionId },
    });
    if (!collection) {
      throw new NotFoundException(`藏品 ${dto.collectionId} 不存在`);
    }

    const observer = await this.userRepository.findOne({
      where: { id: observerId },
    });
    if (!observer) {
      throw new NotFoundException(`用户 ${observerId} 不存在`);
    }

    const observation = this.observationRepository.create({
      ...dto,
      observerId,
    });

    return this.observationRepository.save(observation);
  }

  async update(id: string, dto: Partial<CreateEnvironmentObservationInput>) {
    const observation = await this.observationRepository.findOne({
      where: { id },
    });

    if (!observation) {
      throw new NotFoundException(`环境观测记录 ${id} 不存在`);
    }

    if (dto.collectionId) {
      const collection = await this.collectionRepository.findOne({
        where: { id: dto.collectionId },
      });
      if (!collection) {
        throw new NotFoundException(`藏品 ${dto.collectionId} 不存在`);
      }
    }

    Object.assign(observation, dto);
    return this.observationRepository.save(observation);
  }

  async remove(id: string) {
    const observation = await this.observationRepository.findOne({
      where: { id },
    });

    if (!observation) {
      throw new NotFoundException(`环境观测记录 ${id} 不存在`);
    }

    await this.observationRepository.remove(observation);
    return { deleted: true, id };
  }

  async findByCollection(collectionId: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id: collectionId },
    });
    if (!collection) {
      throw new NotFoundException(`藏品 ${collectionId} 不存在`);
    }

    return this.observationRepository.find({
      where: { collectionId },
      relations: { observer: true },
      order: { observedAt: 'DESC' },
    });
  }

  async getSummary(collectionId: string) {
    const collection = await this.collectionRepository.findOne({
      where: { id: collectionId },
    });
    if (!collection) {
      throw new NotFoundException(`藏品 ${collectionId} 不存在`);
    }

    const rows = await this.observationRepository
      .createQueryBuilder('observation')
      .select(`DATE_TRUNC('day', observation.observedAt)`, 'date')
      .addSelect('MIN(observation.temperature)', 'minTemperature')
      .addSelect('MAX(observation.temperature)', 'maxTemperature')
      .addSelect('AVG(observation.temperature)', 'avgTemperature')
      .addSelect('MIN(observation.humidity)', 'minHumidity')
      .addSelect('MAX(observation.humidity)', 'maxHumidity')
      .addSelect('AVG(observation.humidity)', 'avgHumidity')
      .addSelect('MIN(observation.luxLevel)', 'minLuxLevel')
      .addSelect('MAX(observation.luxLevel)', 'maxLuxLevel')
      .addSelect('AVG(observation.luxLevel)', 'avgLuxLevel')
      .addSelect('COUNT(*)', 'count')
      .where('observation.collectionId = :collectionId', { collectionId })
      .groupBy('DATE_TRUNC(\'day\', observation.observedAt)')
      .orderBy('date', 'DESC')
      .getRawMany();

    return rows.map((row) => ({
      date: row.date,
      count: Number(row.count),
      temperature: {
        min: row.minTemperature !== null ? Number(row.minTemperature) : null,
        max: row.maxTemperature !== null ? Number(row.maxTemperature) : null,
        avg: row.avgTemperature !== null ? Number(row.avgTemperature) : null,
      },
      humidity: {
        min: row.minHumidity !== null ? Number(row.minHumidity) : null,
        max: row.maxHumidity !== null ? Number(row.maxHumidity) : null,
        avg: row.avgHumidity !== null ? Number(row.avgHumidity) : null,
      },
      luxLevel: {
        min: row.minLuxLevel !== null ? Number(row.minLuxLevel) : null,
        max: row.maxLuxLevel !== null ? Number(row.maxLuxLevel) : null,
        avg: row.avgLuxLevel !== null ? Number(row.avgLuxLevel) : null,
      },
    }));
  }

  async batchCreate(
    dtos: CreateEnvironmentObservationInput[],
    observerId: string,
  ) {
    const observer = await this.userRepository.findOne({
      where: { id: observerId },
    });
    if (!observer) {
      throw new NotFoundException(`用户 ${observerId} 不存在`);
    }

    const collectionIds = [...new Set(dtos.map((d) => d.collectionId))];
    const collections = await this.collectionRepository
      .createQueryBuilder('collection')
      .where('collection.id IN (:...collectionIds)', { collectionIds })
      .getMany();

    const foundIds = new Set(collections.map((c) => c.id));
    const missingId = collectionIds.find((id) => !foundIds.has(id));
    if (missingId) {
      throw new NotFoundException(`藏品 ${missingId} 不存在`);
    }

    const observations = dtos.map((dto) =>
      this.observationRepository.create({ ...dto, observerId }),
    );

    return this.observationRepository.save(observations);
  }
}
