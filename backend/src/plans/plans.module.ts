import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  RestorationPlan,
  PlanPhase,
  Collection,
  ApprovalRequest,
  ApprovalStep,
} from '../entities';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RestorationPlan,
      PlanPhase,
      Collection,
      ApprovalRequest,
      ApprovalStep,
    ]),
  ],
  providers: [PlansService],
  controllers: [PlansController],
  exports: [PlansService],
})
export class PlansModule {}
