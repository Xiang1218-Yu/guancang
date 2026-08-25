import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { Collection } from '../database/entities/collection.entity';
import { EnvironmentService } from './environment.service';
import { EnvironmentController } from './environment.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [TypeOrmModule.forFeature([EnvironmentObservation, Collection]), CommonModule],
  controllers: [EnvironmentController],
  providers: [EnvironmentService],
  exports: [EnvironmentService, TypeOrmModule],
})
export class EnvironmentModule {}
