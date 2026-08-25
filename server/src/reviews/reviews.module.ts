import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReviewRecord } from '../database/entities/review-record.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { Approval } from '../database/entities/approval.entity';
import { EnvironmentObservation } from '../database/entities/environment-observation.entity';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ReviewRecord, RestorationPlan, Approval, EnvironmentObservation]),
    CommonModule,
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
