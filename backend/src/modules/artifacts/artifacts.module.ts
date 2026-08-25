import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Artifact } from '../../entities/artifact.entity';
import { InspectionImage } from '../../entities/inspection-image.entity';
import { ConditionReport } from '../../entities/condition-report.entity';
import { RestorationPlan } from '../../entities/restoration-plan.entity';
import { ArtifactsService } from './artifacts.service';
import { ArtifactsController } from './artifacts.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Artifact, InspectionImage, ConditionReport, RestorationPlan])],
  providers: [ArtifactsService],
  controllers: [ArtifactsController],
})
export class ArtifactsModule {}
