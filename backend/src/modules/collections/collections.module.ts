import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Collection,
  CollectionImage,
  ConditionAssessment,
  User,
} from '../../entities';
import { CollectionsService } from './collections.service';
import { CollectionsController } from './collections.controller';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Collection,
      CollectionImage,
      ConditionAssessment,
      User,
    ]),
    StorageModule,
  ],
  controllers: [CollectionsController],
  providers: [CollectionsService],
  exports: [CollectionsService],
})
export class CollectionsModule {}
