import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Material,
  MaterialUsage,
  RestorationPlan,
  RestorationStep,
  User,
} from '../../entities';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Material,
      MaterialUsage,
      RestorationPlan,
      RestorationStep,
      User,
    ]),
  ],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService],
})
export class MaterialsModule {}
