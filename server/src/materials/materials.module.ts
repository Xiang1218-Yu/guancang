import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MaterialBatch } from '../database/entities/material-batch.entity';
import { OperationLog } from '../database/entities/operation-log.entity';
import { Collection } from '../database/entities/collection.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { PlanPhase } from '../database/entities/plan-phase.entity';
import { MaterialsService } from './materials.service';
import { MaterialsController } from './materials.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [TypeOrmModule.forFeature([MaterialBatch, OperationLog, Collection, RestorationPlan, PlanPhase]), CommonModule],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService, TypeOrmModule],
})
export class MaterialsModule {}
