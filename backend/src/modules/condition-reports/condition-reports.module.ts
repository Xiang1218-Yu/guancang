import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConditionReport } from '../../entities/condition-report.entity';
import { ConditionReportsService } from './condition-reports.service';
import { ConditionReportsController } from './condition-reports.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ConditionReport])],
  providers: [ConditionReportsService],
  controllers: [ConditionReportsController],
})
export class ConditionReportsModule {}
