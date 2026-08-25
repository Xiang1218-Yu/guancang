import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Collection } from '../database/entities/collection.entity';
import { InspectionImage } from '../database/entities/inspection-image.entity';
import { ConditionReport } from '../database/entities/condition-report.entity';
import { CollectionsService } from './collections.service';
import { CollectionsController } from './collections.controller';
import { StorageModule } from '../storage/storage.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Collection, InspectionImage, ConditionReport]),
    StorageModule,
    CommonModule,
  ],
  controllers: [CollectionsController],
  providers: [CollectionsService],
  exports: [CollectionsService, TypeOrmModule],
})
export class CollectionsModule {}
