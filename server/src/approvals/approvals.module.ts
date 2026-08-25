import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Approval } from '../database/entities/approval.entity';
import { ApprovalStep } from '../database/entities/approval-step.entity';
import { RestorationPlan } from '../database/entities/restoration-plan.entity';
import { ApprovalsService } from './approvals.service';
import { ApprovalsController } from './approvals.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [TypeOrmModule.forFeature([Approval, ApprovalStep, RestorationPlan]), CommonModule],
  controllers: [ApprovalsController],
  providers: [ApprovalsService],
  exports: [ApprovalsService],
})
export class ApprovalsModule {}
