import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MaterialBatch } from '../../entities/material-batch.entity';
import { PlanMaterial } from '../../entities/plan-material.entity';
import { MaterialsService } from './materials.service';
import { MaterialsController } from './materials.controller';

@Module({
  imports: [TypeOrmModule.forFeature([MaterialBatch, PlanMaterial])],
  providers: [MaterialsService],
  controllers: [MaterialsController],
})
export class MaterialsModule {}
