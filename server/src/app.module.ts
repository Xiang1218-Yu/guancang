import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { StorageModule } from './storage/storage.module';
import { CommonModule } from './common/common.module';
import { CollectionsModule } from './collections/collections.module';
import { PlansModule } from './plans/plans.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { MaterialsModule } from './materials/materials.module';
import { EnvironmentModule } from './environment/environment.module';
import { ReviewsModule } from './reviews/reviews.module';
import { EvidenceModule } from './evidence/evidence.module';
import { OverviewModule } from './overview/overview.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'guancang',
      password: process.env.DB_PASSWORD || 'guancang',
      database: process.env.DB_NAME || 'guancang_evidence',
      autoLoadEntities: true,
      synchronize: true,
      logging: false,
    }),
    AuthModule,
    StorageModule,
    CommonModule,
    CollectionsModule,
    PlansModule,
    ApprovalsModule,
    MaterialsModule,
    EnvironmentModule,
    ReviewsModule,
    EvidenceModule,
    OverviewModule,
  ],
})
export class AppModule {}
