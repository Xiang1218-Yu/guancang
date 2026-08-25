import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvironmentReading } from '../../entities/environment-reading.entity';
import { Artifact } from '../../entities/artifact.entity';
import { EnvironmentService } from './environment.service';
import { EnvironmentController } from './environment.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EnvironmentReading, Artifact])],
  providers: [EnvironmentService],
  controllers: [EnvironmentController],
})
export class EnvironmentModule {}
