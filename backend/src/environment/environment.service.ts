import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EnvironmentObservation } from '../entities';
import { CreateObservationDto } from './dto';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../common/enums';
import { AuthUser } from '../common/current-user.decorator';

/** 环境安全阈值（可按博物馆规范调整） */
const SAFE_RANGES = {
  temperature: { min: 15, max: 25 },
  humidity: { min: 45, max: 60 },
  illuminance: { min: 0, max: 200 },
  uv: { min: 0, max: 75 },
};

@Injectable()
export class EnvironmentService {
  constructor(
    @InjectRepository(EnvironmentObservation)
    private readonly repo: Repository<EnvironmentObservation>,
    private readonly audit: AuditService,
  ) {}

  private computeOutOfRange(dto: CreateObservationDto): boolean {
    const checks: Array<[number | undefined, { min: number; max: number }]> = [
      [dto.temperature, SAFE_RANGES.temperature],
      [dto.humidity, SAFE_RANGES.humidity],
      [dto.illuminance, SAFE_RANGES.illuminance],
      [dto.uv, SAFE_RANGES.uv],
    ];
    return checks.some(
      ([v, range]) => v !== undefined && v !== null && (v < range.min || v > range.max),
    );
  }

  async create(dto: CreateObservationDto, actor: AuthUser) {
    const outOfRange = this.computeOutOfRange(dto);
    const obs = this.repo.create({
      collectionId: dto.collectionId,
      location: dto.location,
      temperature: dto.temperature,
      humidity: dto.humidity,
      illuminance: dto.illuminance,
      uv: dto.uv,
      note: dto.note,
      observedAt: new Date(dto.observedAt),
      outOfRange,
      observedBy: actor?.displayName,
    });
    const saved = await this.repo.save(obs);
    await this.audit.record({
      action: AuditAction.ENV_OBSERVATION,
      entityType: 'collection',
      entityId: dto.collectionId,
      actor,
      metadata: { observationId: saved.id, outOfRange },
    });
    return saved;
  }

  async list(collectionId?: string) {
    const where = collectionId ? { collectionId } : {};
    return this.repo.find({ where, order: { observedAt: 'DESC' } });
  }

  get safeRanges() {
    return SAFE_RANGES;
  }
}
