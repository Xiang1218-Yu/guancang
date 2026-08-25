import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  RestorationPlan,
  RestorationStep,
  OperationLog,
  MaterialUsage,
  Collection,
  User,
  Approval,
  AuditLog,
} from '../../entities';
import { RestorationPlansController } from './restoration-plans.controller';
import { RestorationPlansService } from './restoration-plans.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RestorationPlan,
      RestorationStep,
      OperationLog,
      MaterialUsage,
      Collection,
      User,
      Approval,
      AuditLog,
    ]),
  ],
  controllers: [RestorationPlansController],
  providers: [RestorationPlansService],
  exports: [RestorationPlansService],
})
export class RestorationPlansModule {}
